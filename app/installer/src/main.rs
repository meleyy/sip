#![windows_subsystem = "windows"]
use std::{io::{self,Write},fs,env,path::{Path,PathBuf},process::Command,sync::{Mutex,atomic::{AtomicBool,AtomicU8,Ordering}},thread};
use std::os::windows::{fs::OpenOptionsExt,io::AsRawHandle};
use serde::Deserialize;
use serde_json::{json,Value};

use windows::{core::{Interface,HSTRING,PWSTR},Win32::{System::Com::*,UI::Shell::*,Storage::FileSystem::*,Foundation::HANDLE}};
use winreg::{RegKey,enums::*};
type R<T>=Result<T,Box<dyn std::error::Error+Send+Sync>>;
const APP:&[u8]=include_bytes!("../../src-tauri/target/release/app.exe");
const KEY:&str=r"Software\Microsoft\Windows\CurrentVersion\Uninstall\app.sip.desktop";
const RUN:&str=r"Software\Microsoft\Windows\CurrentVersion\Run";
const UN:&str="Uninstall.exe";
const EXE:&str="Sip.exe";
const ID:&str="app.sip.desktop";
static STAGE:AtomicU8=AtomicU8::new(0);
#[tauri::command]
fn stage()->u8{STAGE.load(Ordering::Acquire)}
static LOCK:AtomicBool=AtomicBool::new(false);
struct Session{folder:Mutex<PathBuf>,remove:bool}
struct Paths{dir:PathBuf,desktop:PathBuf,menu:PathBuf,data:PathBuf,key:String,run:String}
fn hk()->RegKey{RegKey::predef(HKEY_CURRENT_USER)}
fn registered(key:&str)->Option<PathBuf>{hk().open_subkey(key).ok()?.get_value::<String,_>("InstallLocation").ok().map(PathBuf::from)}
fn default_dir()->PathBuf{registered(KEY).unwrap_or_else(||dirs::data_local_dir().unwrap().join(r"Programs\Sip"))}
fn data_file()->PathBuf{dirs::data_dir().unwrap().join(ID).join("sip.json")}
unsafe fn path_from(ptr:PWSTR)->R<PathBuf>{
 let s=unsafe{ptr.to_string()}; unsafe{CoTaskMemFree(Some(ptr.0.cast()))};Ok(s?.into())
}
impl Paths{
 fn new(dir:PathBuf)->R<Self>{
 let menu=unsafe{path_from(SHGetKnownFolderPath(&FOLDERID_Programs,KF_FLAG_DEFAULT,None)?)?};
 Ok(Self{dir,desktop:dirs::desktop_dir().ok_or("Desktop")?.join("Sip.lnk"),menu:menu.join("Sip.lnk"),data:data_file(),key:KEY.into(),run:RUN.into()})
 }
 fn startup(&self)->String{format!("\"{}\" --background",self.dir.join(EXE).display())}
}
struct Apartment;
impl Apartment{fn enter()->R<Self>{unsafe{CoInitializeEx(None,COINIT_APARTMENTTHREADED).ok()?};Ok(Self)}}
impl Drop for Apartment{fn drop(&mut self){unsafe{CoUninitialize()}}}
fn shortcut(path:&Path,target:&Path)->R<()>{
 if path.try_exists()?{return Err("Shortcut already exists".into())}
 unsafe{let link:IShellLinkW=CoCreateInstance(&ShellLink,None,CLSCTX_INPROC_SERVER)?;
 link.SetPath(&HSTRING::from(target.as_os_str()))?;
 let file:IPersistFile=link.cast()?;file.Save(&HSTRING::from(path.as_os_str()),true)?;}
 Ok(())
}
#[tauri::command]
async fn browse(window:tauri::WebviewWindow,state:tauri::State<'_,Session>)->Result<Option<PathBuf>,String>{
 if state.remove||LOCK.load(Ordering::Acquire){return Err("busy".into())}
 let hwnd=window.hwnd().map_err(|e|e.to_string())?.0 as usize;
 let chosen=thread::spawn(move||->R<Option<PathBuf>>{
 let _com=Apartment::enter()?;
 unsafe{let dlg:IFileOpenDialog=CoCreateInstance(&FileOpenDialog,None,CLSCTX_INPROC_SERVER)?;
 dlg.SetOptions(FOS_PICKFOLDERS|FOS_FORCEFILESYSTEM|FOS_PATHMUSTEXIST)?;
 if dlg.Show(Some(windows::Win32::Foundation::HWND(hwnd as _))).is_err(){return Ok(None)}
 let mut p=path_from(dlg.GetResult()?.GetDisplayName(SIGDN_FILESYSPATH)?)?;
 if !p.file_name().is_some_and(|s|s.eq_ignore_ascii_case("Sip")){p.push("Sip")}
 Ok(Some(p))}
 }).join().map_err(|_|"dialog")?.map_err(|e|e.to_string())?;
 if let Some(p)=&chosen{*state.folder.lock().unwrap()=p.clone()}
 Ok(chosen)
}
#[derive(Deserialize)]
struct Options{startup:bool,shortcut:bool,delay:u32,goal:u32,language:String,erase:bool}
fn existing(path:&Path)->R<Value>{
 match fs::read_to_string(path){Ok(s)=>Ok(serde_json::from_str(s.trim_start_matches('\u{feff}'))?),Err(e) if e.kind()==io::ErrorKind::NotFound=>Ok(json!({})),Err(e)=>Err(e.into())}
}
#[tauri::command]
fn initial(s:tauri::State<Session>)->Value{
 let v=existing(&data_file()).unwrap_or_default();
 json!({"remove":s.remove,"folder":*s.folder.lock().unwrap(),"settings":v["settings"]})
}
fn write_new(path:&Path,bytes:&[u8])->R<()>{
 let mut f=fs::File::create_new(path)?;
 if let Err(e)=f.write_all(bytes).and_then(|_|f.sync_all()){drop(f);let _=fs::remove_file(path);return Err(e.into())} Ok(())
}
fn install(p:&Paths,o:&Options,setup:&Path)->R<()>{
 if registered(&p.key).is_some(){return Err("installed".into())}
 if !p.dir.is_absolute()||p.dir.file_name().is_none()||p.dir.is_symlink()||!(3..=16).contains(&o.goal)||!(15..=180).contains(&o.delay){return Err("Invalid configuration".into())}
 if p.dir.exists()&&p.dir.read_dir()?.next().is_some(){return Err("Folder not empty".into())}
 let mut data=existing(&p.data)?;
 if !data.is_object()||(!data["settings"].is_null()&&!data["settings"].is_object()){return Err("Invalid preferences".into())}
 data["settings"]["language"]=json!(o.language);data["settings"]["goal"]=json!(o.goal);data["settings"]["intervalMin"]=json!(o.delay);data["nextDue"]=json!(0);
 let run=hk().create_subkey(&p.run)?.0;
 if run.get_raw_value("Sip").is_ok(){return Err("Startup entry exists".into())}
 let exe=p.dir.join(EXE);let un=p.dir.join(UN);
 let tmp=p.data.with_extension("sip-installing");
 let created=!p.dir.exists();
 fs::create_dir_all(&p.dir)?;
 let mut files=Vec::new();let mut keyed=false;let mut started=false;
 let attempt=(||->R<()>{
 STAGE.store(32,Ordering::Release);write_new(&exe,APP)?;files.push(&exe);
 write_new(&un,&fs::read(setup)?)?;files.push(&un);
 STAGE.store(66,Ordering::Release);shortcut(&p.menu,&exe)?;files.push(&p.menu);
 if o.shortcut{shortcut(&p.desktop,&exe)?;files.push(&p.desktop)}
 fs::create_dir_all(p.data.parent().unwrap())?;
 write_new(&tmp,&serde_json::to_vec_pretty(&data)?)?;files.push(&tmp);
 let (k,status)=hk().create_subkey(&p.key)?;
 if status!=REG_CREATED_NEW_KEY{return Err("Registration exists".into())}
 keyed=true;
 k.set_value("DisplayName",&"Sip")?;k.set_value("DisplayVersion",&env!("CARGO_PKG_VERSION"))?;
 k.set_value("DisplayIcon",&exe.as_os_str())?;k.set_value("InstallLocation",&p.dir.as_os_str())?;
 k.set_value("UninstallString",&format!("\"{}\" --uninstall",un.display()))?;
 k.set_value("NoModify",&1u32)?;k.set_value("NoRepair",&1u32)?;
 k.set_value("DesktopLink",&(o.shortcut as u32))?;
 if o.startup{run.set_value("Sip",&p.startup())?;started=true}
 STAGE.store(92,Ordering::Release);fs::rename(&tmp,&p.data)?;
 Ok(())})();
 if attempt.is_err(){
 if keyed{let _=hk().delete_subkey(&p.key);}
 if started{let _=run.delete_value("Sip");}
 for f in files.iter().rev(){let _=fs::remove_file(f);}
 if created{let _=fs::remove_dir(&p.dir);}
 }
 attempt
}
fn remove_file(path:&Path)->R<()>{
 match fs::remove_file(path){Err(e) if e.kind()!=io::ErrorKind::NotFound=>Err(e.into()),_=>Ok(())}
}
fn remove_link(link:&Path,target:&Path)->R<()>{
 if !link.try_exists()?{return Ok(())}
 unsafe{let l:IShellLinkW=CoCreateInstance(&ShellLink,None,CLSCTX_INPROC_SERVER)?;
 let file:IPersistFile=l.cast()?;
 if file.Load(&HSTRING::from(link.as_os_str()),STGM_READ).is_err(){return Ok(())}
 let mut path=[0u16;1024];
 l.GetPath(&mut path,std::ptr::null_mut(),SLGP_RAWPATH.0 as u32)?;
 if PathBuf::from(String::from_utf16_lossy(&path[..path.iter().position(|v|*v==0).unwrap_or(path.len())]))==target{remove_file(link)?}
 } Ok(())
}
fn uninstall(p:&Paths,erase:bool)->R<()>{
 if registered(&p.key).as_ref()!=Some(&p.dir)||p.dir.is_symlink(){return Err("Not registered".into())}
 let exe=p.dir.join(EXE);let un=p.dir.join(UN);
 if exe.exists()&&fs::read(&exe)?!=APP{return Err("Different version".into())}
 if exe.exists(){fs::OpenOptions::new().write(true).share_mode(0).open(&exe).map_err(|_|"running")?;}
 STAGE.store(32,Ordering::Release);
 let k=hk().open_subkey(&p.key)?;
 if k.get_value::<u32,_>("DesktopLink")?==1{remove_link(&p.desktop,&exe)?}
 remove_link(&p.menu,&exe)?;
 let run=hk().create_subkey(&p.run)?.0;
 if let Ok(value)=run.get_value::<String,_>("Sip"){
 if value==p.startup()||value==format!("{} --background",exe.display()){run.delete_value("Sip")?}
 }
 STAGE.store(66,Ordering::Release);remove_file(&exe)?;
 if erase{remove_file(&p.data)?;}
 STAGE.store(92,Ordering::Release);remove_file(&un)?;
 let _=fs::remove_dir(&p.dir);
 drop(k);hk().delete_subkey(&p.key)?;
 Ok(())
}
#[tauri::command]
async fn apply(s:tauri::State<'_,Session>,options:Options)->Result<(),String>{
 if LOCK.swap(true,Ordering::AcqRel){return Err("busy".into())}
 STAGE.store(10,Ordering::Release);
 let dir=s.folder.lock().unwrap().clone();let remove=s.remove;
 let result=thread::spawn(move||->R<()>{
 let _com=Apartment::enter()?;let p=Paths::new(dir)?;
 if remove{
 if fs::read(p.dir.join(UN))?!=fs::read(env::current_exe()?)?{return Err("Use the installed uninstaller".into())}
 uninstall(&p,options.erase)}else{install(&p,&options,&env::current_exe()?)}
 }).join();
 LOCK.store(false,Ordering::Release);
 result.map_err(|_|"error")?.map_err(|e|e.to_string())
}
#[tauri::command]
fn launch(s:tauri::State<Session>)->Result<(),String>{
 let dir=s.folder.lock().unwrap();
 if s.remove||registered(KEY).as_ref()!=Some(&*dir){return Err("not installed".into())}
 Command::new(dir.join(EXE)).arg("--welcome").spawn().map_err(|e|e.to_string())?;Ok(())
}
// Run maintenance outside the app directory so Windows can release both installed executables.
fn main(){
 let me=env::current_exe().unwrap();
 let dir=default_dir();
 let worker=env::args_os().any(|a|a=="--maintenance");
 if !worker&&me==dir.join(UN)&&registered(KEY).is_some(){
 let temp=env::temp_dir().join(format!("Sip-remove-{}-{}.exe",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
 if write_new(&temp,&fs::read(&me).unwrap()).is_ok()&&Command::new(temp).current_dir(env::temp_dir()).arg("--maintenance").spawn().is_ok(){return}
 }
 let remove=worker||env::args_os().any(|a|a=="--uninstall");
 tauri::Builder::default().manage(Session{folder:Mutex::new(dir),remove})
 .on_window_event(|_,event|if let tauri::WindowEvent::CloseRequested{api,..}=event{if LOCK.load(Ordering::Acquire){api.prevent_close()}})
 .invoke_handler(tauri::generate_handler![initial,browse,apply,launch,stage])
 .build(tauri::generate_context!()).expect("Sip Setup").run_return(|_,_|{});
 if worker&&me.parent()==Some(env::temp_dir().as_path())&&me.file_name().unwrap().to_string_lossy().starts_with("Sip-remove-"){
 if let Ok(file)=fs::OpenOptions::new().access_mode(0x10000).open(&me){
 let info=FILE_DISPOSITION_INFO_EX{Flags:FILE_DISPOSITION_INFO_EX_FLAGS(FILE_DISPOSITION_FLAG_DELETE.0|FILE_DISPOSITION_FLAG_POSIX_SEMANTICS.0)};
 unsafe{let _=SetFileInformationByHandle(HANDLE(file.as_raw_handle()),FileDispositionInfoEx,(&info as *const FILE_DISPOSITION_INFO_EX).cast(),std::mem::size_of_val(&info) as u32);}
 }
 }
}

#[cfg(test)]
mod tests{
use super::*;
#[test]
fn isolated_install_cycle()->R<()>{
 let _com=Apartment::enter()?;
 let id=format!("SipTest{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)?.as_nanos());
 let base=env::temp_dir().join(&id);
 fs::create_dir(&base)?;
 let k=format!(r"Software\{}",id);
 let p=Paths{dir:base.join("Été 水").join("Sip"),menu:base.join("Menu.lnk"),desktop:base.join("Desktop.lnk"),data:base.join("sip.json"),run:format!(r"{}\Run",k),key:format!(r"{}\App",k)};
 let o=Options{startup:true,shortcut:true,goal:10,delay:60,language:"fr".into(),erase:false};
 let me=env::current_exe()?;
 write_new(&p.data,br#"{"history":{"test":3}}"#)?;
 fs::create_dir_all(&p.dir)?;
 let sentinel=p.dir.join("untouched.txt");write_new(&sentinel,b"file")?;
 assert!(install(&p,&o,&me).is_err());assert!(sentinel.exists());fs::remove_file(&sentinel)?;
 write_new(&p.desktop,b"existing")?;
 assert!(install(&p,&o,&me).is_err());assert!(!p.menu.exists());assert!(!p.dir.join(EXE).exists());assert_eq!(fs::read(&p.desktop)?,b"existing");fs::remove_file(&p.desktop)?;
 for erase in [false,true]{
 install(&p,&o,&me)?;
 assert!(p.desktop.exists()&&p.menu.exists()&&p.dir.join(UN).exists());
 assert_eq!(fs::read(p.dir.join(EXE))?,APP);
 assert_eq!(existing(&p.data)?["history"]["test"],3);
 assert_eq!(existing(&p.data)?["settings"]["language"],"fr");
 assert_eq!(existing(&p.data)?["settings"]["intervalMin"],60);
 assert_eq!(existing(&p.data)?["settings"]["goal"],10);
 assert_eq!(hk().open_subkey(&p.run)?.get_value::<String,_>("Sip")?,p.startup());
 assert!(install(&p,&o,&me).is_err());
 let held=fs::File::open(p.dir.join(EXE))?;
 assert!(uninstall(&p,erase).is_err());drop(held);
 uninstall(&p,erase)?;
 assert!(!p.dir.exists()&&!p.desktop.exists()&&!p.menu.exists()&&registered(&p.key).is_none());
 assert!(hk().open_subkey(&p.run)?.get_raw_value("Sip").is_err());
 assert_eq!(p.data.exists(),!erase);
 }
 hk().delete_subkey(&p.run)?;hk().delete_subkey(&k)?;
 fs::remove_dir(base.join("Été 水"))?;fs::remove_dir(base)?;
 Ok(())
}
}
