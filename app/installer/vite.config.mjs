import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {fileURLToPath} from "node:url";
const path = name=>fileURLToPath(new URL(name,import.meta.url));
export default defineConfig({root:path("./ui/"),plugins:[react()],resolve:{alias:{"@":path("../../site/src"),"@fontsource-variable":path("../../site/node_modules/@fontsource-variable")},dedupe:["react","react-dom","motion"]},build:{outDir:path("./dist"),emptyOutDir:true}})
