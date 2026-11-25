"use client";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from "react";
import {usePathname} from "next/navigation";
import {ArrowRight} from "lucide-react";
import {CmsImage,CmsVideo} from "@/components/SiteControls";
import "./atelier-intro.css";
const subscribeReducedMotion=(callback:()=>void)=>{const query=window.matchMedia("(prefers-reduced-motion: reduce)");query.addEventListener("change",callback);return()=>query.removeEventListener("change",callback)};
const getReducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const getServerReducedMotion=()=>false;
const splashSeenKey="dioka_splash_viewed_v3";
export function AtelierSplashScreen(){
 const pathname=usePathname(),dialog=useRef<HTMLDialogElement>(null),video=useRef<HTMLVideoElement>(null);
 const [visible,setVisible]=useState(()=>pathname==="/"),[fading,setFading]=useState(false),[failed,setFailed]=useState(false),[ready,setReady]=useState(false);
 const reduced=useSyncExternalStore(subscribeReducedMotion,getReducedMotion,getServerReducedMotion);
 const enter=useCallback(()=>{try{sessionStorage.setItem(splashSeenKey,"true")}catch{}setFading(true);},[]);
 useLayoutEffect(()=>{if(pathname!=="/")return;let seen=false;try{seen=Boolean(sessionStorage.getItem(splashSeenKey))}catch{};/* eslint-disable-next-line react-hooks/set-state-in-effect -- reconcile the session marker before the browser paints the server-rendered splash */setVisible(!seen)},[pathname]);
 useEffect(()=>{const replay=()=>{setFading(false);setVisible(true);setFailed(false);setReady(false);};window.addEventListener("show-atelier-splash",replay);return()=>window.removeEventListener("show-atelier-splash",replay);},[]);
 useEffect(()=>{if(!visible)return;const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;document.body.style.overflow="hidden";dialog.current?.focus();video.current?.play().catch(()=>{});const timer=setTimeout(enter,reduced?1800:6500);return()=>{clearTimeout(timer);document.body.style.overflow=overflow;previous?.focus();};},[visible,reduced,enter]);
 useEffect(()=>{if(!fading)return;const timer=setTimeout(()=>{setVisible(false);setFading(false)},450);return()=>clearTimeout(timer);},[fading]);
 if(!visible)return null;
 return <div ref={dialog} className={"dioka-intro"+(fading?" is-leaving":"")} role="dialog" aria-modal="true" aria-label="Dioka atelier introduction" tabIndex={-1} onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();enter()}}}>
  <CmsImage className="dioka-intro-film is-poster" src="/dioka-white-studio-shoemaker.webp" srcKey="splash-studio-poster" width={1672} height={941} alt="" aria-hidden="true" loading="eager" decoding="async"/>
  {!reduced&&!failed&&<CmsVideo ref={video} className="dioka-intro-film" style={{opacity:ready?1:0}} src="/dioka-white-studio-loop.mp4" srcKey="splash-studio-film" width={1280} height={720} poster="/dioka-white-studio-shoemaker.webp" posterKey="splash-studio-poster" muted autoPlay loop playsInline preload="metadata" aria-hidden="true" onLoadedData={()=>setReady(true)} onError={()=>setFailed(true)}/>}
  <h1 className="dioka-intro-wordmark">DIOKA</h1>
  <button type="button" className="dioka-intro-enter" aria-label="Enter Dioka" onClick={enter} autoFocus><ArrowRight size={23} strokeWidth={1.2}/></button>
 </div>;
}
