import {language} from "@/components/Picker";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/geist";
import {createRoot} from "react-dom/client";
import {invoke} from "@tauri-apps/api/core";
import {getCurrentWindow} from "@tauri-apps/api/window";
import "@/app/globals.css";
import Setup from "@/app/setup/Setup";
const root=createRoot(document.getElementById("root")!);
invoke<{remove:boolean;folder:string}>("initial").then(info=>root.render(<Setup native={{...info,invoke,close:()=>getCurrentWindow().close()}}/>)).catch(()=>{document.body.style.background="white";root.render(<div>Sip · {language().failed}<button aria-label={language().close} onClick={()=>getCurrentWindow().close()}>×</button></div>)});

