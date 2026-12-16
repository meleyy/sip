import {execFileSync} from "node:child_process";
import {copyFileSync,mkdirSync,readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const path = relative=>fileURLToPath(new URL(relative,import.meta.url));
if(process.platform!=="win32"||process.arch!=="x64")throw new Error("Windows x64 required");
function run(command,args,cwd="./"){
 execFileSync(command,args,{cwd:path(cwd),stdio:"inherit"});
}
// Keep app, native setup and the Next.js preview in sync.
for(const f of ["Picker.tsx","strings.json","picker.css"])copyFileSync(path("../src/lib/"+f),path("../../site/src/components/"+f));
const locales=JSON.parse(readFileSync(path("../src/lib/strings.json"),"utf8"));
for(const [id,locale] of Object.entries(locales)){
 for(const key of Object.keys(locales.en))if(!locale[key])throw new Error(id+" "+key);
}
run(process.execPath,["node_modules/@tauri-apps/cli/tauri.js","build","--no-bundle"],"../");
run(process.execPath,["../node_modules/vite/bin/vite.js","build","--config","vite.config.mjs"]);
run("cargo",["test","--release","--locked"]);
run("cargo",["build","--release","--locked"]);
mkdirSync(path("../src-tauri/target/release/bundle/setup"),{recursive:true});
for(const f of ["../src-tauri/target/release/bundle/setup/Sip-Setup.exe","../../site/public/Sip-Setup.exe"])
 copyFileSync(path("target/release/sip-setup.exe"),path(f));

