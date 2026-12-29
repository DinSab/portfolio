import type { Metadata, Viewport } from "next";
import Fitness from "./Fitness";
export const metadata: Metadata = {title:"Private Journal — DIN / ARCHIVE", robots:{index:false,follow:false},referrer:"no-referrer"};
export const viewport: Viewport = { themeColor:"#101313" };
export default function Page(){return <Fitness/>;}
