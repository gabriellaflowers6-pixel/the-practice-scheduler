import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, addDoc, updateDoc, deleteDoc, onSnapshot, setDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDt1o294hpi_U3H6p_NILz9T9wnLtBeUlU",
  authDomain: "the-practice-scheduler.firebaseapp.com",
  projectId: "the-practice-scheduler",
  storageBucket: "the-practice-scheduler.firebasestorage.app",
  messagingSenderId: "154057851179",
  appId: "1:154057851179:web:d7cfa962e734e16451456e"
};
const fireApp = initializeApp(firebaseConfig);
const db = getFirestore(fireApp);

const TEAM=[{name:"Gabby",color:"#4ade80"},{name:"JoYi",color:"#fb923c"},{name:"Jayleen",color:"#c084fc"},{name:"Alison",color:"#f472b6"},{name:"Kailani",color:"#38bdf8"},{name:"Kobe",color:"#facc15"}];
const TZS=[{label:"Colorado Springs",zone:"America/Denver",abbr:"MT"},{label:"Chicago",zone:"America/Chicago",abbr:"CT"},{label:"Japan",zone:"Asia/Tokyo",abbr:"JST"}];
const SLOTS=96;
const DL=["S","M","T","W","T","F","S"];
const WF=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

function gid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function f12(d,tz){return new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit",hour12:true,timeZone:tz}).format(d)}
function fFull(d,tz){return new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit",hour12:true,timeZone:tz,month:"short",day:"numeric"}).format(d)}
function hmTZ(d,tz){const p=new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit",hour12:false,timeZone:tz}).formatToParts(d);let h=parseInt(p.find(x=>x.type==="hour").value);return{hour:h===24?0:h,minute:parseInt(p.find(x=>x.type==="minute").value)}}
function evMatch(ev,ds){if(ev.startISO.slice(0,10)===ds)return true;const r=ev.recurrenceRule;if(!r||r==="none")return false;const day=new Date(ds+"T12:00:00").getDay();if(r==="weekdays")return day>=1&&day<=5;if(r==="weekly")return day===new Date(ev.startISO.slice(0,10)+"T12:00:00").getDay();if(r.startsWith("custom:"))return r.split(":")[1].split(",").map(Number).includes(day);return false}
function avMatch(a,ds){if(a.date===ds)return true;const r=a.recurrenceRule;if(!r||r==="none")return false;const day=new Date(ds+"T12:00:00").getDay();if(r==="weekdays")return day>=1&&day<=5;if(r==="weekly")return day===new Date(a.date+"T12:00:00").getDay();if(r.startsWith("custom:"))return r.split(":")[1].split(",").map(Number).includes(day);return false}
function taskMatch(t,ds){if(t.dueDate===ds)return true;const r=t.recurrenceRule;if(!r||r==="none")return false;const day=new Date(ds+"T12:00:00").getDay();if(r==="weekdays")return day>=1&&day<=5;if(r==="weekly")return day===new Date(t.dueDate+"T12:00:00").getDay();if(r.startsWith("custom:"))return r.split(":")[1].split(",").map(Number).includes(day);return false}
function monthDays(yr,mo){const fd=new Date(yr,mo,1).getDay(),dim=new Date(yr,mo+1,0).getDate(),d=[];for(let i=0;i<fd;i++)d.push({day:0,cur:false,date:""});for(let i=1;i<=dim;i++)d.push({day:i,cur:true,date:yr+"-"+String(mo+1).padStart(2,"0")+"-"+String(i).padStart(2,"0")});var rem=7-d.length%7;if(rem<7)for(let i=0;i<rem;i++)d.push({day:0,cur:false,date:""});return d}
function s2t(s){return String(Math.floor(s/4)).padStart(2,"0")+":"+String((s%4)*15).padStart(2,"0")}
function t2s(s){const p=s.split(":");return parseInt(p[0])*4+Math.floor(parseInt(p[1])/15)}
function s12(s){const h=Math.floor(s/4),m=(s%4)*15;return(h%12||12)+":"+String(m).padStart(2,"0")+" "+(h<12?"AM":"PM")}
function dur(a,b){const ms=new Date(b)-new Date(a);const m=Math.round(ms/60000);if(m<60)return m+"m";const h=Math.floor(m/60),r=m%60;return r?h+"h "+r+"m":h+"h"}
function isoToTZ12(isoStr,tz){var d=new Date(isoStr);return new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit",hour12:true,timeZone:tz}).format(d)}
function isoRangeInTZ(startISO,endISO,tz){return isoToTZ12(startISO,tz)+" – "+isoToTZ12(endISO,tz)}
function taskVisibleTo(task,personName){var assignees=task.assignees||[];return assignees.indexOf(personName)!==-1||task.reportTo===personName}
function localToday(){const n=new Date();return n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")+"-"+String(n.getDate()).padStart(2,"0")}
function weekDates(ds){const d=new Date(ds+"T12:00:00");const dow=d.getDay();return Array.from({length:7},function(_,i){const nd=new Date(d);nd.setDate(d.getDate()-dow+i);return nd.getFullYear()+"-"+String(nd.getMonth()+1).padStart(2,"0")+"-"+String(nd.getDate()).padStart(2,"0")})}
function shiftDate(ds,n){var d=new Date(ds+"T12:00:00");d.setDate(d.getDate()+n);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
var styles = "\n@import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=JetBrains+Mono:wght@400;500&display=swap');\n:root{--bg1:#0a1628;--bg2:#111d35;--bg3:#192847;--bgH:#1e3156;--t1:#e8e4df;--t2:#a0a8b8;--tM:#6b7a90;--aB:#d4c5a9;--aY:#f5d97e;--aYd:rgba(245,217,126,0.15);--bd:rgba(255,255,255,0.06);--bdL:rgba(255,255,255,0.1);--sh:0 4px 24px rgba(0,0,0,0.3);--shL:0 12px 48px rgba(0,0,0,0.5);--r:12px;--rs:8px;--rx:6px;--tr:0.25s cubic-bezier(0.4,0,0.2,1);--wh:rgba(245,217,126,0.04)}\n*{margin:0;padding:0;box-sizing:border-box}body{font-family:'DM Sans',sans-serif;background:var(--bg1);color:var(--t1);min-height:100vh;overflow-x:hidden}\n.app{min-height:100vh;background:radial-gradient(ellipse at 20% 0%,rgba(25,40,71,0.8) 0%,transparent 60%),radial-gradient(ellipse at 80% 100%,rgba(17,29,53,0.6) 0%,transparent 50%),var(--bg1)}\n.tb{position:sticky;top:0;z-index:100;background:linear-gradient(180deg,var(--bg2) 0%,rgba(17,29,53,0.95) 100%);backdrop-filter:blur(16px);border-bottom:1px solid var(--bd);padding:0 32px;height:64px;display:flex;align-items:center;gap:24px}\n.tb-logo{font-weight:700;font-size:18px;color:var(--aB);letter-spacing:-0.02em}.tb-logo span{color:var(--aY);font-weight:300}\n.tb-clk{display:flex;gap:16px;margin-left:auto;align-items:center}\n.clk{display:flex;flex-direction:column;align-items:center;gap:2px}.clk-l{font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:var(--tM);font-weight:500}.clk-t{font-family:'JetBrains Mono',monospace;font-size:14px;font-weight:500;color:var(--aY)}\n.mc{max-width:1440px;margin:0 auto;padding:24px 32px 64px;display:flex;flex-direction:column;gap:20px}\n.w{background:var(--bg2);border:1px solid var(--bd);border-radius:var(--r);overflow:hidden;box-shadow:var(--sh)}\n.wh{display:flex;align-items:center;justify-content:space-between;padding:16px 24px;cursor:pointer;user-select:none;border-bottom:1px solid var(--bd);transition:var(--tr)}.wh:hover{background:var(--bgH)}\n.wh h2{font-size:16px;font-weight:600;display:flex;align-items:center;gap:10px}.wh h2 .ic{width:8px;height:8px;border-radius:50%;background:var(--aY)}\n.xb{background:var(--bg3);border:1px solid var(--bdL);color:var(--t2);width:32px;height:32px;border-radius:var(--rx);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:var(--tr);font-size:14px}.xb:hover{background:var(--bgH);color:var(--t1)}\n.wb{overflow:hidden;transition:max-height 0.4s cubic-bezier(0.4,0,0.2,1),opacity 0.3s ease}.wb.cl{max-height:0!important;opacity:0}.wb.ex{opacity:1}\n.gc{display:flex;align-items:center;gap:12px;padding:16px 24px;border-bottom:1px solid var(--bd);flex-wrap:wrap}\n.dd{font-weight:600;font-size:15px;color:var(--aB);font-family:'JetBrains Mono',monospace}\n.cr{display:flex;gap:8px;align-items:center;margin-left:auto;flex-wrap:wrap}\n.mt{display:flex;background:var(--bg3);border-radius:20px;padding:2px;border:1px solid var(--bdL)}\n.mtb{padding:4px 14px;border-radius:18px;font-size:11px;font-weight:600;cursor:pointer;border:none;background:transparent;color:var(--tM);transition:var(--tr);font-family:inherit}.mtb.ac{background:var(--aYd);color:var(--aY)}\n.sab{padding:5px 14px;border-radius:20px;font-size:11px;font-weight:600;cursor:pointer;border:1px dashed rgba(74,222,128,0.4);background:rgba(74,222,128,0.08);color:#4ade80;transition:var(--tr);font-family:inherit}.sab:hover{background:rgba(74,222,128,0.15);border-style:solid}\n.tp{display:flex;gap:6px;flex-wrap:wrap}\n.tpl{padding:4px 12px;border-radius:20px;font-size:12px;font-weight:500;cursor:pointer;border:1.5px solid transparent;transition:var(--tr);opacity:0.6;background:var(--bg3);color:var(--t2)}.tpl.ac{opacity:1;border-color:currentColor}.tpl:hover{opacity:0.85}\n.gw{overflow-x:auto;padding:0 0 8px}.gg{min-width:1400px;position:relative}\n.hl{display:flex;padding-left:140px}.hlb{width:calc((100% - 140px)/24);min-width:calc(1260px/24);font-size:10px;color:var(--tM);padding:4px 2px 8px;font-family:'JetBrains Mono',monospace}\n.tr{display:flex;align-items:stretch;border-bottom:1px solid var(--bd);min-height:64px}.tr:last-child{border-bottom:none}\n.tl{width:140px;min-width:140px;padding:8px 12px;display:flex;flex-direction:column;border-right:1px solid var(--bd);background:var(--bg2);position:sticky;left:0;z-index:5;gap:4px;padding-top:12px}\n.tlt{display:flex;align-items:flex-start;justify-content:space-between}.tln{font-size:13px;font-weight:600}.tla{font-size:10px;color:var(--tM);text-transform:uppercase;letter-spacing:0.1em}\n.tcb{width:20px;height:20px;border-radius:4px;background:transparent;border:1px solid var(--bdL);color:var(--tM);font-size:9px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:var(--tr);flex-shrink:0;margin-top:2px}.tcb:hover{background:var(--bgH);color:var(--t1)}\n.rb{display:flex;align-items:center;gap:8px;padding:8px 24px;background:var(--bg3);border-bottom:1px solid var(--bd)}.rb>span{font-size:11px;color:var(--tM);font-weight:500}\n.rc{padding:3px 12px;border-radius:16px;font-size:11px;font-weight:600;cursor:pointer;border:1px solid var(--bdL);background:var(--bg2);color:var(--t2);transition:var(--tr);display:flex;align-items:center;gap:5px}.rc:hover{background:var(--bgH);border-color:var(--aY)}.rc .p{color:var(--aY);font-size:13px;font-weight:700}\n.ra{padding:3px 12px;border-radius:16px;font-size:11px;font-weight:600;cursor:pointer;border:1px dashed var(--aY);background:transparent;color:var(--aY);transition:var(--tr);margin-left:auto;font-family:inherit}.ra:hover{background:var(--aYd)}\n.sc{flex:1;position:relative;display:flex;flex-direction:column}.sm{display:flex;flex:1;position:relative;min-height:40px}\n.sl{width:calc(100%/96);min-width:13px;flex-shrink:0;border-right:1px solid transparent;position:relative;cursor:crosshair;transition:background 0.1s ease}.sl:nth-child(2n+1){border-right-color:var(--bd)}.sl.whr{background:var(--wh)}.sl:hover{background:rgba(245,217,126,0.06)}\n.ge{position:absolute;top:4px;height:calc(100% - 8px);border-radius:var(--rx);padding:2px 6px;font-size:10px;font-weight:600;color:#fff;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:pointer;z-index:3;box-shadow:0 2px 8px rgba(0,0,0,0.3);transition:transform 0.15s ease;display:flex;align-items:center;gap:4px;min-width:20px}.ge:hover{transform:translateY(-1px);z-index:10}\n.ge .ccb{background:rgba(0,0,0,0.35);padding:0 4px;border-radius:8px;font-size:8px;min-width:14px;text-align:center;line-height:14px;height:14px}\n.dp{position:absolute;top:2px;height:calc(100% - 4px);border-radius:var(--rx);z-index:2;pointer-events:none}.dp.ed{background:rgba(245,217,126,0.25);border:2px dashed var(--aY)}.dp.ad{background:rgba(74,222,128,0.2);border:2px dashed #4ade80}\n.ctl{position:absolute;top:0;bottom:0;width:2px;background:var(--aY);z-index:8;pointer-events:none;box-shadow:0 0 8px rgba(245,217,126,0.4)}.ctl:before{content:'';position:absolute;top:-3px;left:-3px;width:8px;height:8px;border-radius:50%;background:var(--aY)}\n.ash{display:flex;align-items:center;padding:10px 24px;gap:10px;border-bottom:1px solid var(--bd);border-top:1px solid var(--bd);background:rgba(74,222,128,0.02)}\n.ast{font-size:12px;font-weight:700;color:#4ade80;text-transform:uppercase;letter-spacing:0.08em;display:flex;align-items:center;gap:8px}.ast:before{content:'';width:8px;height:8px;border-radius:50%;background:#4ade80}\n.asdh{font-size:11px;color:var(--tM);margin-left:auto;font-style:italic}\n.apr{display:flex;align-items:stretch;border-bottom:1px solid var(--bd);min-height:36px}.apr:last-child{border-bottom:none}\n.apl{width:140px;min-width:140px;padding:0 12px;display:flex;align-items:center;gap:8px;border-right:1px solid var(--bd);background:var(--bg2);position:sticky;left:0;z-index:5}\n.apd{width:10px;height:10px;border-radius:50%}.apn{font-size:12px;font-weight:600;white-space:nowrap}\n.aps{display:flex;flex:1;position:relative}\n.apb{position:absolute;top:4px;height:calc(100% - 8px);border-radius:4px;display:flex;align-items:center;padding:0 6px;font-size:9px;font-weight:600;color:rgba(255,255,255,0.7);overflow:hidden;white-space:nowrap}\n.ape{width:calc(100%/96);min-width:13px;flex-shrink:0;border-right:1px solid var(--bd)}.ape:nth-child(4n+1){border-right-color:var(--bdL)}\n.olr{display:flex;align-items:stretch;border-top:1px solid var(--bd);min-height:28px}\n.oll{width:140px;min-width:140px;padding:0 12px;display:flex;align-items:center;font-size:10px;color:var(--tM);font-weight:600;border-right:1px solid var(--bd);background:var(--bg2);position:sticky;left:0;z-index:5}\n.ols{display:flex;flex:1}.olc{width:calc(100%/96);min-width:13px;flex-shrink:0;position:relative;transition:background 0.15s ease}.olc:hover .htt{opacity:1;transform:translateX(-50%) translateY(0)}\n.htt{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%) translateY(4px);background:var(--bg1);border:1px solid var(--bdL);border-radius:var(--rx);padding:8px 12px;font-size:11px;white-space:nowrap;z-index:50;pointer-events:none;opacity:0;transition:opacity 0.15s ease,transform 0.15s ease;box-shadow:var(--shL);min-width:120px}\n.httc{font-weight:700;color:var(--aY);font-size:13px;margin-bottom:4px}.httn{display:flex;flex-direction:column;gap:2px}.httni{display:flex;align-items:center;gap:6px;color:var(--t2)}.httnid{width:6px;height:6px;border-radius:50%}\n.mo{position:fixed;inset:0;background:rgba(0,0,0,0.6);backdrop-filter:blur(4px);z-index:200;display:flex;align-items:center;justify-content:center;animation:fI .2s ease}\n@keyframes fI{from{opacity:0}to{opacity:1}}@keyframes sU{from{transform:translateY(20px);opacity:0}to{transform:translateY(0);opacity:1}}@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}\n.md{background:var(--bg2);border:1px solid var(--bdL);border-radius:var(--r);padding:28px;width:480px;max-width:95vw;max-height:90vh;overflow-y:auto;box-shadow:var(--shL);animation:sU .25s ease}\n.md h3{font-size:18px;font-weight:600;color:var(--aB);margin-bottom:20px}\n.mf{margin-bottom:16px}.mf label{display:block;font-size:12px;font-weight:500;color:var(--t2);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px}\n.mf input,.mf select,.mf textarea{width:100%;padding:10px 14px;background:var(--bg3);border:1px solid var(--bdL);border-radius:var(--rx);color:var(--t1);font-family:inherit;font-size:14px;outline:none;transition:var(--tr)}\n.mf input:focus,.mf select:focus,.mf textarea:focus{border-color:var(--aY);box-shadow:0 0 0 2px rgba(245,217,126,0.15)}\n.mf textarea{resize:vertical;min-height:60px}.mf select{cursor:pointer}.mf select option{background:var(--bg3);color:var(--t1)}\n.mr{display:flex;gap:12px}.mr .mf{flex:1}\n.ms{display:flex;gap:6px;flex-wrap:wrap}\n.mso{padding:5px 12px;border-radius:20px;font-size:12px;cursor:pointer;border:1.5px solid var(--bdL);background:var(--bg3);color:var(--t2);transition:var(--tr)}.mso.sel{border-color:currentColor;background:rgba(255,255,255,0.05);color:var(--t1)}\n.ro{display:flex;gap:6px;flex-wrap:wrap}\n.rop{padding:5px 12px;border-radius:20px;font-size:12px;cursor:pointer;border:1.5px solid var(--bdL);background:var(--bg3);color:var(--t2);transition:var(--tr)}.rop.ac{border-color:var(--aY);background:var(--aYd);color:var(--aY)}.rop.ag{border-color:#4ade80;background:rgba(74,222,128,0.1);color:#4ade80}\n.wdc{display:flex;gap:6px;margin-top:8px}\n.wdb{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;cursor:pointer;border:1.5px solid var(--bdL);background:var(--bg3);color:var(--t2);transition:var(--tr)}.wdb.ck{background:var(--aYd);border-color:var(--aY);color:var(--aY)}.wdb.ckg{background:rgba(74,222,128,0.1);border-color:#4ade80;color:#4ade80}\n.ma{display:flex;gap:10px;justify-content:flex-end;margin-top:24px}\n.btn{padding:10px 20px;border-radius:var(--rx);font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;transition:var(--tr);border:none}\n.bp{background:var(--aY);color:var(--bg1)}.bp:hover{background:#f7e3a0}\n.bg{background:#4ade80;color:var(--bg1)}.bg:hover{background:#6ee7a0}\n.bs{background:var(--bg3);color:var(--t2);border:1px solid var(--bdL)}.bs:hover{background:var(--bgH);color:var(--t1)}\n.bdd{background:rgba(239,68,68,0.15);color:#f87171;border:1px solid rgba(239,68,68,0.2)}.bdd:hover{background:rgba(239,68,68,0.25)}\n.bat{background:var(--bg3);color:var(--aY);border:1px dashed var(--aY);padding:6px 14px;font-size:12px}\n.dbw{display:flex;align-items:center;gap:8px;padding:10px 14px;background:rgba(251,191,36,0.1);border:1px solid rgba(251,191,36,0.2);border-radius:var(--rx);margin-bottom:16px;font-size:13px;color:#fbbf24}\n.als{padding:12px 24px;border-top:1px solid var(--bd);background:rgba(74,222,128,0.03)}.alt{font-size:11px;font-weight:600;color:#4ade80;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:8px}\n.ale{display:flex;align-items:center;gap:8px;padding:4px 0;font-size:12px}.aled{width:8px;height:8px;border-radius:50%}.alen{font-weight:600;min-width:60px}\n.alet{font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--t2)}.aler{font-size:10px;color:var(--tM);padding:2px 8px;background:var(--bg3);border-radius:10px}\n.alex{width:18px;height:18px;border-radius:4px;background:transparent;border:1px solid rgba(239,68,68,0.2);color:#f87171;font-size:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;margin-left:auto;transition:var(--tr)}.alex:hover{background:rgba(239,68,68,0.15)}\n.ds{margin-bottom:16px}.dsl{font-size:11px;font-weight:600;color:var(--tM);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px}\n.dtr{display:flex;align-items:center;gap:10px;padding:6px 0;font-size:13px}.dtl{font-size:10px;color:var(--tM);text-transform:uppercase;letter-spacing:0.08em;min-width:110px}.dtt{font-family:'JetBrains Mono',monospace;font-weight:500}\n.da{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.dac{display:flex;align-items:center;gap:5px;padding:4px 10px;border-radius:16px;font-size:12px;font-weight:500;background:var(--bg3);border:1px solid var(--bdL)}.dacd{width:7px;height:7px;border-radius:50%}\n.dcf{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.dcfc{padding:3px 10px;border-radius:16px;font-size:11px;font-weight:600;background:rgba(74,222,128,0.1);border:1px solid rgba(74,222,128,0.3);color:#4ade80;display:flex;align-items:center;gap:4px}\n.dn{padding:10px 14px;background:var(--bg3);border-radius:var(--rx);font-size:13px;color:var(--t2);line-height:1.5;white-space:pre-wrap}\n.cfb{display:flex;align-items:center;gap:8px;padding:12px 0;border-top:1px solid var(--bd);margin-top:8px;flex-wrap:wrap}\n.cfb select{padding:6px 10px;background:var(--bg3);border:1px solid var(--bdL);border-radius:var(--rx);color:var(--t1);font-family:inherit;font-size:13px;outline:none}\n.cms{border-top:1px solid var(--bd);padding-top:12px;margin-top:12px}.cml{max-height:200px;overflow-y:auto;margin-bottom:8px}\n.cm{padding:8px 0;border-bottom:1px solid var(--bd)}.cm:last-child{border-bottom:none}\n.cmh{display:flex;align-items:center;gap:6px;margin-bottom:4px}.cmn{font-size:12px;font-weight:600}.cmt2{font-size:10px;color:var(--tM)}.cmx{font-size:13px;color:var(--t2);line-height:1.4}\n.cma{display:flex;gap:6px;margin-top:4px}.cma input{flex:1;padding:6px 10px;background:var(--bg3);border:1px solid var(--bdL);border-radius:var(--rx);color:var(--t1);font-family:inherit;font-size:13px;outline:none}.cma input:focus{border-color:var(--aY)}\n.cma select{width:110px;padding:6px 8px;background:var(--bg3);border:1px solid var(--bdL);border-radius:var(--rx);color:var(--t1);font-family:inherit;font-size:12px;outline:none}\n.po{position:fixed;z-index:200;background:var(--bg2);border:1px solid var(--bdL);border-radius:var(--r);padding:16px;box-shadow:var(--shL);min-width:260px;animation:sU .2s ease}\n.po h4{font-size:14px;font-weight:600;color:#4ade80;margin-bottom:12px;display:flex;align-items:center;gap:8px}\n.por{font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--aB);margin-bottom:12px;padding:8px 12px;background:var(--bg3);border-radius:var(--rx)}\n.cc-c{padding:12px 16px}.cc-nav{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.cc-nav h3{font-size:16px;font-weight:600;color:var(--aB)}\n.cnb{display:flex;gap:8px}.cnbt{background:var(--bg3);border:1px solid var(--bdL);color:var(--t2);min-width:36px;height:36px;padding:0 10px;border-radius:var(--rx);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:var(--tr);font-size:14px;font-family:inherit}.cnbt:hover{background:var(--bgH);color:var(--t1)}\n.cg{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}.cwd{text-align:center;font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:var(--tM);padding:4px 0;font-weight:500}\n.cd{display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:var(--rs);cursor:pointer;transition:var(--tr);gap:2px;padding:8px 4px}.cd.empty{visibility:hidden;padding:0;height:0;min-height:0}\n.cd:hover{background:var(--bgH)}.cd.om{opacity:0.3}.cd.sel{background:var(--aYd);border:1.5px solid var(--aY)}.cd.tod{box-shadow:inset 0 0 0 1px var(--aB)}\n.cdn{font-size:14px;font-weight:500}.cdt{display:flex;gap:2px;height:6px}.cdot{width:6px;height:6px;border-radius:50%}\n.wkw{padding:16px 20px}.wk-sel{display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap}\n.wk-sel label{font-size:12px;font-weight:600;color:var(--t2);text-transform:uppercase;letter-spacing:0.08em}\n.wk-days{display:flex;gap:4px;margin-bottom:16px}\n.wk-day{flex:1;padding:8px 4px;border-radius:var(--rx);text-align:center;cursor:pointer;border:1.5px solid var(--bdL);background:var(--bg3);transition:var(--tr);font-weight:600;color:var(--t2)}.wk-day.ac{background:var(--aYd);border-color:var(--aY);color:var(--aY)}.wk-day:hover:not(.ac){background:var(--bgH)}\n.wk-dn{font-size:10px;color:var(--tM);display:block;margin-bottom:2px}.wk-dnum{font-size:14px;display:block}\n.wk-sched{display:flex;flex-direction:column;gap:6px}\n.wk-block{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:var(--rx);background:var(--bg3);border-left:3px solid;cursor:pointer;transition:var(--tr)}.wk-block:hover{background:var(--bgH)}\n.wk-bt{font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--aB);min-width:180px}\n.wk-badge{font-size:11px;font-weight:600;padding:2px 10px;border-radius:12px}\n.wk-title{font-size:13px;font-weight:500}\n.wk-empty{text-align:center;padding:24px;color:var(--tM);font-size:13px;font-style:italic}\n.wk-toggle{display:flex;background:var(--bg3);border-radius:20px;padding:2px;border:1px solid var(--bdL);margin-left:auto}\n.wk-togb{padding:4px 12px;border-radius:18px;font-size:10px;font-weight:600;cursor:pointer;border:none;background:transparent;color:var(--tM);transition:var(--tr);font-family:inherit}.wk-togb.ac{background:var(--aYd);color:var(--aY)}\n.ag-day{margin-bottom:12px}.ag-day:last-child{margin-bottom:0}\n.ag-dh{font-size:12px;font-weight:600;color:var(--t2);padding:4px 0;margin-bottom:4px;display:flex;align-items:center;gap:8px}\n.ag-dh.today{color:var(--aY)}\n.ag-dh .ag-dot{width:6px;height:6px;border-radius:50%;background:var(--tM)}\n.ag-dh.today .ag-dot{background:var(--aY)}\n.ag-cnt{font-size:10px;color:var(--tM);font-weight:400}\n.ag-none{font-size:11px;color:var(--tM);font-style:italic;padding:2px 0 2px 14px}\n.cal-evlist{padding:10px 16px;border-top:1px solid var(--bd);background:rgba(245,217,126,0.02);max-height:200px;overflow-y:auto}\n.cal-evlist-title{font-size:11px;font-weight:600;color:var(--aY);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:10px}\n.cal-ev-item{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:var(--rx);background:var(--bg3);margin-bottom:4px;cursor:pointer;transition:var(--tr);border-left:3px solid;flex-wrap:wrap}\n.cal-ev-item:hover{background:var(--bgH)}\n.cal-ev-time{font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--aB);min-width:130px}\n.cal-ev-title{font-size:13px;font-weight:600;flex:1}\n.cal-ev-org{font-size:11px;color:var(--t2);display:flex;align-items:center;gap:4px}\n.cal-ev-dot{width:7px;height:7px;border-radius:50%}\n.cal-no-ev{padding:12px 24px;font-size:12px;color:var(--tM);font-style:italic;border-top:1px solid var(--bd)}\n::-webkit-scrollbar{height:8px;width:8px}::-webkit-scrollbar-track{background:var(--bg1)}::-webkit-scrollbar-thumb{background:var(--bg3);border-radius:4px}\n.split-row{display:flex;gap:0;align-items:stretch}\n.split-panel{overflow:hidden}\n.split-resizer{width:8px;min-width:8px;cursor:col-resize;background:var(--bd);position:relative;transition:background 0.15s ease;flex-shrink:0;border-radius:4px;margin:0 2px}\n.split-resizer:hover,.split-resizer:active{background:var(--aY)}\n.split-resizer::after{content:'';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:2px;height:32px;border-radius:1px;background:var(--tM)}\n.split-resizer:hover::after,.split-resizer:active::after{background:var(--bg1)}\n@media(max-width:900px){.split-row{flex-direction:column}.split-resizer{display:none}.split-panel{width:100%!important}}\n.v-resizer{height:8px;cursor:row-resize;background:var(--bd);position:relative;transition:background 0.15s ease;border-radius:4px;margin:2px 0;flex-shrink:0}\n.v-resizer:hover,.v-resizer:active{background:var(--aY)}\n.v-resizer::after{content:'';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:32px;height:2px;border-radius:1px;background:var(--tM)}\n.v-resizer:hover::after,.v-resizer:active::after{background:var(--bg1)}\n.v-scroll{overflow-y:auto;overflow-x:hidden}\n.ov-grid{display:flex;gap:3px;margin-bottom:8px}\n.ov-col{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0}\n.ov-dh{text-align:center;font-size:9px;color:var(--tM);font-weight:600;padding:2px 0;text-transform:uppercase}\n.ov-dh.today{color:var(--aY)}\n.ov-track{position:relative;height:60px;background:var(--bg3);border-radius:4px;overflow:hidden}\n.ov-blk{position:absolute;top:0;bottom:0;border-radius:2px;opacity:0.7;min-width:2px}\n.ov-now{position:absolute;top:0;bottom:0;width:1px;background:var(--aY);z-index:2}\n.nb-wrap{position:relative}.nb-dd{position:absolute;top:calc(100% + 6px);left:0;background:var(--bg2);border:1px solid var(--bdL);border-radius:var(--rs);box-shadow:var(--shL);min-width:180px;z-index:150;animation:sU .15s ease;overflow:hidden}\n.nb-item{display:flex;align-items:center;gap:10px;padding:10px 16px;cursor:pointer;transition:var(--tr);font-size:13px;font-weight:500;border-bottom:1px solid var(--bd)}.nb-item:last-child{border-bottom:none}.nb-item:hover{background:var(--bgH)}\n.nb-ic{width:28px;height:28px;border-radius:var(--rx);display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0}\n.nb-desc{font-size:10px;color:var(--tM);font-weight:400;margin-top:1px}\n.task-w{background:var(--bg2);border:1px solid var(--bd);border-radius:var(--r);overflow:hidden;box-shadow:var(--sh)}\n.task-item{display:flex;align-items:center;gap:10px;padding:8px 16px;border-bottom:1px solid var(--bd);transition:var(--tr)}.task-item:last-child{border-bottom:none}.task-item:hover{background:var(--bgH)}\n.task-cb{width:18px;height:18px;border-radius:50%;border:2px solid var(--bdL);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:var(--tr);flex-shrink:0;font-size:10px;color:transparent}.task-cb:hover{border-color:var(--aY)}.task-cb.done{background:#4ade80;border-color:#4ade80;color:#fff}\n.task-txt{font-size:13px;flex:1}.task-txt.done{text-decoration:line-through;opacity:0.5}\n.task-date{font-size:10px;color:var(--tM);font-family:'JetBrains Mono',monospace}\n.task-del{width:20px;height:20px;border-radius:4px;background:transparent;border:none;color:var(--tM);font-size:12px;cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:0;transition:var(--tr)}.task-item:hover .task-del{opacity:1}.task-del:hover{color:#f87171}\n.notif-bar{padding:10px 32px;background:rgba(251,191,36,0.08);border-bottom:1px solid rgba(251,191,36,0.2);display:flex;align-items:center;gap:12px;cursor:pointer;transition:var(--tr)}.notif-bar:hover{background:rgba(251,191,36,0.12)}\n.notif-bar.has-overdue{background:rgba(239,68,68,0.08);border-bottom-color:rgba(239,68,68,0.2)}.notif-bar.has-overdue:hover{background:rgba(239,68,68,0.12)}\n.notif-badge{min-width:22px;height:22px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;padding:0 6px}\n.notif-items{padding:8px 32px 12px;background:rgba(251,191,36,0.04);border-bottom:1px solid rgba(251,191,36,0.15)}\n.notif-item{display:flex;align-items:center;gap:10px;padding:6px 12px;border-radius:var(--rx);background:var(--bg3);margin-bottom:4px;font-size:12px;border-left:3px solid}\n.notif-dismiss{margin-left:auto;background:transparent;border:1px solid var(--bdL);color:var(--tM);padding:4px 12px;border-radius:12px;font-size:11px;cursor:pointer;font-family:inherit;transition:var(--tr)}.notif-dismiss:hover{background:var(--bgH);color:var(--t1)}\n.search-wrap{position:relative;flex:1;max-width:320px;margin:0 8px}\n.search-input{width:100%;padding:7px 14px 7px 32px;background:var(--bg3);border:1px solid var(--bdL);border-radius:20px;color:var(--t1);font-family:inherit;font-size:13px;outline:none;transition:var(--tr)}.search-input:focus{border-color:var(--aY);box-shadow:0 0 0 2px rgba(245,217,126,0.15)}\n.search-icon{position:absolute;left:10px;top:50%;transform:translateY(-50%);font-size:13px;color:var(--tM);pointer-events:none}\n.search-results{position:absolute;top:calc(100% + 6px);left:0;right:0;background:var(--bg2);border:1px solid var(--bdL);border-radius:var(--rs);box-shadow:var(--shL);max-height:300px;overflow-y:auto;z-index:150;animation:sU .15s ease}\n.search-item{display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;transition:var(--tr);font-size:13px;border-bottom:1px solid var(--bd)}.search-item:last-child{border-bottom:none}.search-item:hover{background:var(--bgH)}\n.search-type{font-size:9px;font-weight:700;padding:2px 8px;border-radius:8px;text-transform:uppercase;flex-shrink:0}\n.export-wrap{position:relative}\n.export-dd{position:absolute;top:calc(100% + 6px);right:0;background:var(--bg2);border:1px solid var(--bdL);border-radius:var(--rs);box-shadow:var(--shL);min-width:220px;z-index:150;animation:sU .15s ease;overflow:hidden}\n.export-item{display:flex;align-items:center;gap:10px;padding:10px 16px;cursor:pointer;transition:var(--tr);font-size:13px;font-weight:500;border-bottom:1px solid var(--bd)}.export-item:last-child{border-bottom:none}.export-item:hover{background:var(--bgH)}\n.toast{position:fixed;bottom:32px;left:50%;transform:translateX(-50%);background:var(--aY);color:var(--bg1);padding:10px 24px;border-radius:20px;font-size:13px;font-weight:600;z-index:300;animation:sU .2s ease;box-shadow:var(--shL)}\n@media(max-width:768px){.tb{padding:0 12px;gap:12px;flex-wrap:wrap;height:auto;min-height:56px;padding-top:8px;padding-bottom:8px}.mc{padding:12px 12px 48px}.gc{padding:10px 12px;gap:8px}.gw .gg{min-width:800px}.search-wrap{max-width:100%;order:10;flex-basis:100%;margin:4px 0}.nb-dd{left:auto;right:0}.md{width:95vw;padding:16px}}\n@media(max-width:600px){.tb-clk{display:none}}\n";

function EventDetails(props){
  var ev=props.event,onClose=props.onClose,onEdit=props.onEdit,onConfirm=props.onConfirm,onUnconfirm=props.onUnconfirm,onAddComment=props.onAddComment;
  var _a=useState(""),myN=_a[0],setMyN=_a[1];
  var _b=useState(""),cN=_b[0],setCN=_b[1];
  var _c=useState(""),cT=_c[0],setCT=_c[1];
  var org=TEAM.find(function(m){return m.name===ev.organizer});
  var conf=ev.confirmed||[];var cmts=ev.comments||[];
  var sD=new Date(ev.startISO),eD=new Date(ev.endISO);
  var iC=myN&&conf.includes(myN);
  function handleComment(){if(cN&&cT.trim()){onAddComment(ev.id,cN,cT.trim());setCT("")}}
  return(
    <div className="mo" onClick={onClose}><div className="md" onClick={function(e){e.stopPropagation()}}>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:20}}>
        <div style={{width:12,height:12,borderRadius:"50%",background:org?org.color:"#888",flexShrink:0}}/>
        <h3 style={{margin:0}}>{ev.title}</h3>
        {cmts.length>0&&<span style={{marginLeft:"auto",background:"rgba(245,217,126,0.15)",color:"var(--aY)",padding:"2px 8px",borderRadius:12,fontSize:11,fontWeight:700}}>{"💬 "+cmts.length}</span>}
      </div>
      <div className="ds"><div className="dsl">Organizer</div><div className="da"><span className="dac"><span className="dacd" style={{background:org?org.color:"#888"}}/>{ev.organizer}</span></div></div>
      <div className="ds"><div className="dsl">{"Duration — "+dur(ev.startISO,ev.endISO)}</div>{TZS.map(function(t){return <div key={t.zone} className="dtr"><span className="dtl">{t.label+" ("+t.abbr+")"}</span><span className="dtt">{fFull(sD,t.zone)+" → "+f12(eD,t.zone)}</span></div>})}</div>
      {(ev.invitees||[]).length>0&&<div className="ds"><div className="dsl">Invitees</div><div className="da">{ev.invitees.map(function(n){var m=TEAM.find(function(t){return t.name===n});return <span key={n} className="dac"><span className="dacd" style={{background:m?m.color:"#888"}}/>{n}</span>})}</div></div>}
      {ev.notes&&<div className="ds"><div className="dsl">Notes</div><div className="dn">{ev.notes}</div></div>}
      {conf.length>0&&<div className="ds"><div className="dsl">{"Confirmed ("+conf.length+")"}</div><div className="dcf">{conf.map(function(n){var m=TEAM.find(function(t){return t.name===n});return <span key={n} className="dcfc"><span style={{width:6,height:6,borderRadius:"50%",background:m?m.color:"#888"}}/>{"✓ "+n}</span>})}</div></div>}
      <div className="cfb">
        <span style={{fontSize:12,fontWeight:600,color:"var(--t2)"}}>Confirm attendance?</span>
        <select value={myN} onChange={function(e){setMyN(e.target.value)}}><option value="">Select your name…</option>{TEAM.map(function(m){return <option key={m.name} value={m.name}>{m.name}</option>})}</select>
        {myN&&!iC&&<button className="btn bg" style={{padding:"6px 16px",fontSize:12}} onClick={function(){onConfirm(ev.id,myN)}}>✓ Confirm</button>}
        {myN&&iC&&<button className="btn bdd" style={{padding:"6px 16px",fontSize:12}} onClick={function(){onUnconfirm(ev.id,myN)}}>✕ Withdraw</button>}
      </div>
      <div className="cms">
        <div className="dsl">{"Comments"+(cmts.length>0?" ("+cmts.length+")":"")}</div>
        {cmts.length>0&&<div className="cml">{cmts.map(function(c,i){var m=TEAM.find(function(t){return t.name===c.by});return <div key={i} className="cm"><div className="cmh"><span style={{width:7,height:7,borderRadius:"50%",background:m?m.color:"#888",display:"inline-block"}}/><span className="cmn" style={{color:m?m.color:"#888"}}>{c.by}</span><span className="cmt2">{new Date(c.at).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}</span></div><div className="cmx">{c.text}</div></div>})}</div>}
        <div className="cma">
          <select value={cN} onChange={function(e){setCN(e.target.value)}}><option value="">Name…</option>{TEAM.map(function(m){return <option key={m.name} value={m.name}>{m.name}</option>})}</select>
          <input value={cT} onChange={function(e){setCT(e.target.value)}} placeholder="Add a comment…" onKeyDown={function(e){if(e.key==="Enter")handleComment()}}/>
          <button className="btn bg" style={{padding:"6px 12px",fontSize:12}} onClick={handleComment} disabled={!cN||!cT.trim()}>Send</button>
        </div>
      </div>
      <div className="ma"><button className="btn bs" onClick={onClose}>Close</button><button className="btn bp" onClick={onEdit}>Edit Event</button></div>
    </div></div>
  );
}

function EventModal(props){
  var onClose=props.onClose,ee=props.editEvent,defaultStart=props.defaultStart,defaultEnd=props.defaultEnd,defaultTZ=props.defaultTZ,allEvents=props.allEvents,selectedDate=props.selectedDate,onAdd=props.onAdd,onUpdate=props.onUpdate,onDelete=props.onDelete;
  var _a=useState(ee?ee.organizer:TEAM[0].name),org=_a[0],sOrg=_a[1];
  var _b=useState(ee?ee.invitees||[]:[]),inv=_b[0],sInv=_b[1];
  var _c=useState(ee?ee.title:""),title=_c[0],sTitle=_c[1];
  var _d=useState(ee?ee.notes:""),notes=_d[0],sNotes=_d[1];
  var _e=useState(ee?ee.startISO.slice(11,16):(defaultStart||"09:00")),st=_e[0],sSt=_e[1];
  var _f=useState(ee?ee.endISO.slice(11,16):(defaultEnd||"09:30")),et=_f[0],sEt=_f[1];
  var _g=useState(ee?ee.timezone||TZS[0].zone:(defaultTZ||TZS[0].zone)),tz=_g[0],sTz=_g[1];
  var _dt=useState(ee?ee.startISO.slice(0,10):selectedDate),evDate=_dt[0],sEvDate=_dt[1];
  var initRec=ee&&ee.recurrenceRule&&ee.recurrenceRule.startsWith("custom")?"custom":(ee?ee.recurrenceRule||"none":"none");
  var _h=useState(initRec),rec=_h[0],sRec=_h[1];
  var initCd=ee&&ee.recurrenceRule&&ee.recurrenceRule.startsWith("custom:")?ee.recurrenceRule.split(":")[1].split(",").map(Number):[1,2,3,4,5];
  var _i=useState(initCd),cd=_i[0],sCd=_i[1];
  var dbl=useMemo(function(){var s=evDate+"T"+st+":00",e=evDate+"T"+et+":00";return allEvents.some(function(ev){return ev.id!==(ee?ee.id:null)&&ev.organizer===org&&ev.startISO<e&&ev.endISO>s})},[org,st,et,allEvents,evDate,ee]);
  function submit(){if(!title.trim())return;var d={title:title.trim(),organizer:org,invitees:inv,startISO:evDate+"T"+st+":00",endISO:evDate+"T"+et+":00",timezone:tz,recurrenceRule:rec==="custom"?"custom:"+cd.join(","):rec,notes:notes};if(ee){onUpdate(ee.id,d)}else{onAdd(d)}onClose()}
  return(
    <div className="mo" onClick={onClose}><div className="md" onClick={function(e){e.stopPropagation()}}>
      <h3>{ee?"Edit Event":"New Event"}</h3>
      {dbl&&<div className="dbw">{"⚠ "+org+" has an overlapping event"}</div>}
      <div className="mf"><label>Organizer</label><select value={org} onChange={function(e){sOrg(e.target.value)}}>{TEAM.map(function(m){return <option key={m.name} value={m.name}>{m.name}</option>})}</select></div>
      <div className="mf"><label>Invitees</label><div className="ms">{TEAM.filter(function(m){return m.name!==org}).map(function(m){return <span key={m.name} className={"mso"+(inv.includes(m.name)?" sel":"")} style={inv.includes(m.name)?{borderColor:m.color,color:m.color}:{}} onClick={function(){sInv(function(p){return p.includes(m.name)?p.filter(function(n){return n!==m.name}):[].concat(p,[m.name])})}}>{m.name}</span>})}</div></div>
      <div className="mf"><label>Event Title *</label><input value={title} onChange={function(e){sTitle(e.target.value)}} placeholder="Meeting title..." autoFocus/></div>
      <div className="mf"><label>Date</label><input type="date" value={evDate} onChange={function(e){sEvDate(e.target.value)}}/></div>
      <div className="mr"><div className="mf"><label>Start</label><input type="time" value={st} onChange={function(e){sSt(e.target.value)}}/></div><div className="mf"><label>End</label><div style={{display:"flex",gap:8}}><input type="time" value={et} onChange={function(e){sEt(e.target.value)}} style={{flex:1}}/><button className="btn bat" onClick={function(){var p=et.split(":");var t=parseInt(p[0])*60+parseInt(p[1])+15;sEt(String(Math.floor(t/60)%24).padStart(2,"0")+":"+String(t%60).padStart(2,"0"))}}>+15m</button></div></div></div>
      <div className="mf"><label>Timezone</label><select value={tz} onChange={function(e){sTz(e.target.value)}}>{TZS.map(function(t){return <option key={t.zone} value={t.zone}>{t.label+" ("+t.abbr+")"}</option>})}</select></div>
      <div className="mf"><label>Recurrence</label><div className="ro">{[["none","This day only"],["weekdays","Every weekday"],["custom","Custom days"],["weekly","Weekly"]].map(function(pair){return <span key={pair[0]} className={"rop"+(rec===pair[0]?" ac":"")} onClick={function(){sRec(pair[0])}}>{pair[1]}</span>})}</div>{rec==="custom"&&<div className="wdc">{DL.map(function(d,i){return <span key={i} className={"wdb"+(cd.includes(i)?" ck":"")} onClick={function(){sCd(function(p){return p.includes(i)?p.filter(function(x){return x!==i}):[].concat(p,[i])})}}>{d}</span>})}</div>}</div>
      <div className="mf"><label>Notes</label><textarea value={notes} onChange={function(e){sNotes(e.target.value)}} placeholder="Optional notes..." rows={2}/></div>
      <div className="ma">{ee&&<button className="btn bdd" onClick={function(){onDelete(ee.id);onClose()}}>Delete</button>}<button className="btn bs" onClick={onClose}>Cancel</button><button className="btn bp" onClick={submit} disabled={!title.trim()}>{ee?"Save":"Create"}</button></div>
    </div></div>
  );
}

function AvailModal(props){
  var onClose=props.onClose,selectedDate=props.selectedDate,onAdd=props.onAdd;
  var _a=useState(TEAM[0].name),user=_a[0],sUser=_a[1];
  var _d=useState(TZS[0].zone),tz=_d[0],sTz=_d[1];
  var dayNames=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  var dayShort=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  // Each day can have multiple time blocks
  var initDays={};for(var di=0;di<7;di++)initDays[di]={enabled:di>=1&&di<=5,blocks:[{start:"09:00",end:"17:00"}]};
  var _days=useState(initDays),days=_days[0],setDays=_days[1];
  function toggleDay(d){setDays(function(p){var n=Object.assign({},p);n[d]=Object.assign({},n[d],{enabled:!n[d].enabled});return n})}
  function updateDayBlock(d,idx,field,val){setDays(function(p){var n=Object.assign({},p);var bl=n[d].blocks.map(function(b,i){if(i!==idx)return b;var u=Object.assign({},b);u[field]=val;return u});n[d]=Object.assign({},n[d],{blocks:bl});return n})}
  function addDayBlock(d){setDays(function(p){var n=Object.assign({},p);n[d]=Object.assign({},n[d],{blocks:n[d].blocks.concat([{start:"12:00",end:"17:00"}])});return n})}
  function removeDayBlock(d,idx){setDays(function(p){var n=Object.assign({},p);n[d]=Object.assign({},n[d],{blocks:n[d].blocks.filter(function(_,i){return i!==idx})});return n})}
  var _rec=useState("weekly"),recurring=_rec[0],setRecurring=_rec[1];
  function copyToAll(srcDay){setDays(function(p){var n=Object.assign({},p);var srcBlocks=JSON.parse(JSON.stringify(n[srcDay].blocks));for(var i=0;i<7;i++){if(n[i].enabled&&i!==srcDay)n[i]=Object.assign({},n[i],{blocks:srcBlocks})}return n})}
  // Compute the date for each weekday based on selectedDate's week
  function dayDate(dayIdx){var sel=new Date(selectedDate+"T12:00:00");var selDow=sel.getDay();var diff=dayIdx-selDow;var d=new Date(sel);d.setDate(sel.getDate()+diff);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
  function handleSave(){for(var d=0;d<7;d++){if(!days[d].enabled)continue;var dd=dayDate(d);days[d].blocks.forEach(function(b){onAdd({user:user,date:dd,startTime:b.start,endTime:b.end,timezone:tz,recurrenceRule:recurring,status:"available"})})}onClose()}
  return(
    <div className="mo" onClick={onClose}><div className="md" style={{width:540,maxWidth:"95vw"}} onClick={function(e){e.stopPropagation()}}>
      <h3 style={{color:"#4ade80"}}>Set Weekly Availability</h3>
      <div className="mf"><label>Team Member</label><select value={user} onChange={function(e){sUser(e.target.value)}}>{TEAM.map(function(m){return <option key={m.name} value={m.name}>{m.name}</option>})}</select></div>
      <div className="mf"><label>Your Timezone</label><select value={tz} onChange={function(e){sTz(e.target.value)}}>{TZS.map(function(t){return <option key={t.zone} value={t.zone}>{t.label+" ("+t.abbr+")"}</option>})}</select></div>
      <div className="mf"><label>Recurrence</label>
        <div style={{display:"flex",gap:6}}>
          <span className={"rop"+(recurring==="none"?" ag":"")} onClick={function(){setRecurring("none")}} style={{cursor:"pointer"}}>This week only</span>
          <span className={"rop"+(recurring==="weekly"?" ag":"")} onClick={function(){setRecurring("weekly")}} style={{cursor:"pointer"}}>Every week</span>
        </div>
      </div>
      <div className="mf"><label>Select Days & Times</label>
        {[1,2,3,4,5,6,0].map(function(d){return <div key={d} style={{marginBottom:10,padding:"8px 12px",borderRadius:"var(--rx)",background:days[d].enabled?"rgba(74,222,128,0.05)":"transparent",border:"1px solid "+(days[d].enabled?"rgba(74,222,128,0.2)":"var(--bdL)"),transition:"var(--tr)"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:days[d].enabled?8:0}}>
            <div onClick={function(){toggleDay(d)}} style={{width:20,height:20,borderRadius:4,border:"2px solid "+(days[d].enabled?"#4ade80":"var(--bdL)"),background:days[d].enabled?"#4ade80":"transparent",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:12,flexShrink:0,transition:"var(--tr)"}}>{days[d].enabled?"✓":""}</div>
            <span style={{fontSize:13,fontWeight:600,color:days[d].enabled?"var(--t1)":"var(--tM)",flex:1}}>{dayNames[d]}</span>
            {days[d].enabled&&<button onClick={function(){copyToAll(d)}} style={{fontSize:10,padding:"2px 8px",borderRadius:12,border:"1px solid var(--bdL)",background:"var(--bg3)",color:"var(--tM)",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}} title="Copy these times to all other enabled days">Copy to all</button>}
          </div>
          {days[d].enabled&&<div>
            {days[d].blocks.map(function(b,i){return <div key={i} style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
              <input type="time" value={b.start} onChange={function(e){updateDayBlock(d,i,"start",e.target.value)}} style={{flex:1,padding:"6px 8px",background:"var(--bg3)",border:"1px solid var(--bdL)",borderRadius:"var(--rx)",color:"var(--t1)",fontFamily:"inherit",fontSize:12}}/>
              <span style={{color:"var(--tM)",fontSize:11}}>to</span>
              <input type="time" value={b.end} onChange={function(e){updateDayBlock(d,i,"end",e.target.value)}} style={{flex:1,padding:"6px 8px",background:"var(--bg3)",border:"1px solid var(--bdL)",borderRadius:"var(--rx)",color:"var(--t1)",fontFamily:"inherit",fontSize:12}}/>
              {days[d].blocks.length>1&&<button onClick={function(){removeDayBlock(d,i)}} style={{width:20,height:20,borderRadius:"50%",background:"rgba(239,68,68,0.15)",border:"1px solid rgba(239,68,68,0.3)",color:"#f87171",fontSize:10,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>✕</button>}
            </div>})}
            <button onClick={function(){addDayBlock(d)}} style={{padding:"3px 10px",borderRadius:16,fontSize:10,fontWeight:600,cursor:"pointer",border:"1px dashed rgba(74,222,128,0.4)",background:"rgba(74,222,128,0.08)",color:"#4ade80",fontFamily:"inherit",marginTop:2}}>+ Add block</button>
          </div>}
        </div>})}
      </div>
      <div className="ma"><button className="btn bs" onClick={onClose}>Cancel</button><button className="btn bg" onClick={handleSave}>Save Availability</button></div>
    </div></div>
  );
}

function AvailPop(props){
  var x=props.x,y=props.y,startSlot=props.startSlot,endSlot=props.endSlot,activeUser=props.activeUser,onClose=props.onClose,selectedDate=props.selectedDate,onAdd=props.onAdd;
  var _a=useState("none"),rec=_a[0],sRec=_a[1];
  var _b=useState([1,2,3,4,5]),cd=_b[0],sCd=_b[1];
  var _c=useState(TZS[0].zone),tz=_c[0],sTz=_c[1];
  var mn=Math.min(startSlot,endSlot),mx=Math.max(startSlot,endSlot)+1;
  return(
    <div>
      <div style={{position:"fixed",inset:0,zIndex:199}} onClick={onClose}/>
      <div className="po" style={{top:Math.min(y,window.innerHeight-380),left:Math.min(x+10,window.innerWidth-290)}}>
        <h4><span style={{width:8,height:8,borderRadius:"50%",background:"#4ade80",display:"inline-block"}}/> {activeUser+"'s Availability"}</h4>
        <div className="por">{s12(mn)+" → "+s12(mx)}</div>
        <div className="mf" style={{marginBottom:8}}><label style={{fontSize:11,marginBottom:4}}>Timezone</label><select value={tz} onChange={function(e){sTz(e.target.value)}} style={{padding:"6px 10px",fontSize:12}}>{TZS.map(function(t){return <option key={t.zone} value={t.zone}>{t.label+" ("+t.abbr+")"}</option>})}</select></div>
        <div className="mf" style={{marginBottom:12}}><label style={{fontSize:11,marginBottom:4}}>Recurrence</label><div className="ro">{[["none","Today only"],["weekdays","Weekdays"],["custom","Custom"],["weekly","Weekly"]].map(function(pair){return <span key={pair[0]} className={"rop"+(rec===pair[0]?" ag":"")} onClick={function(){sRec(pair[0])}}>{pair[1]}</span>})}</div>{rec==="custom"&&<div className="wdc" style={{marginTop:6}}>{DL.map(function(d,i){return <span key={i} className={"wdb"+(cd.includes(i)?" ckg":"")} onClick={function(){sCd(function(p){return p.includes(i)?p.filter(function(xx){return xx!==i}):[].concat(p,[i])})}} style={{width:26,height:26,fontSize:10}}>{d}</span>})}</div>}</div>
        <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}><button className="btn bs" onClick={onClose} style={{padding:"6px 14px",fontSize:12}}>Cancel</button><button className="btn bg" onClick={function(){onAdd({user:activeUser,date:selectedDate,startTime:s2t(mn),endTime:s2t(mx),timezone:tz,recurrenceRule:rec==="custom"?"custom:"+cd.join(","):rec,status:"available"});onClose()}} style={{padding:"6px 14px",fontSize:12}}>Save</button></div>
      </div>
    </div>
  );
}

function TaskModal(props){
  var onClose=props.onClose,onAdd=props.onAdd,onUpdate=props.onUpdate,onDelete=props.onDelete,selectedDate=props.selectedDate,editTask=props.editTask;
  var _a=useState(editTask?editTask.title:""),title=_a[0],sTitle=_a[1];
  var _b=useState(editTask?editTask.assignees||[editTask.assignee||TEAM[0].name]:[TEAM[0].name]),assignees=_b[0],sAssignees=_b[1];
  var _c=useState(editTask?editTask.dueDate:selectedDate),dueDate=_c[0],sDueDate=_c[1];
  var _d=useState(editTask?editTask.notes||"":""),notes=_d[0],sNotes=_d[1];
  var _e=useState(editTask?editTask.priority||"normal":"normal"),priority=_e[0],sPriority=_e[1];
  var _f=useState(editTask?editTask.reportTo||"":""),reportTo=_f[0],sReportTo=_f[1];
  var initRec=editTask&&editTask.recurrenceRule&&editTask.recurrenceRule.startsWith("custom")?"custom":(editTask?editTask.recurrenceRule||"none":"none");
  var _rec=useState(initRec),rec=_rec[0],sRec=_rec[1];
  var initCd=editTask&&editTask.recurrenceRule&&editTask.recurrenceRule.startsWith("custom:")?editTask.recurrenceRule.split(":")[1].split(",").map(Number):[1,2,3,4,5];
  var _cd=useState(initCd),cd=_cd[0],sCd=_cd[1];
  function toggleAssignee(name){sAssignees(function(p){return p.includes(name)?p.filter(function(n){return n!==name}):[].concat(p,[name])})}
  function submit(){if(!title.trim())return;var d={title:title.trim(),assignees:assignees,dueDate:dueDate,notes:notes,priority:priority,reportTo:reportTo,recurrenceRule:rec==="custom"?"custom:"+cd.join(","):rec};if(editTask){onUpdate(editTask.id,d)}else{onAdd(d)}onClose()}
  return(
    <div className="mo" onClick={onClose}><div className="md" onClick={function(e){e.stopPropagation()}} style={{width:460}}>
      <h3 style={{color:editTask?"var(--aB)":"var(--aY)"}}>{editTask?"Edit Task":"New Task"}</h3>
      <div className="mf"><label>Task *</label><input value={title} onChange={function(e){sTitle(e.target.value)}} placeholder="What needs to be done?" autoFocus/></div>
      <div className="mf"><label>Assign to (select multiple)</label><div className="ms">{TEAM.map(function(m){return <span key={m.name} className={"mso"+(assignees.includes(m.name)?" sel":"")} style={assignees.includes(m.name)?{borderColor:m.color,color:m.color}:{}} onClick={function(){toggleAssignee(m.name)}}>{m.name}</span>})}</div></div>
      <div className="mr"><div className="mf"><label>Report to</label><select value={reportTo} onChange={function(e){sReportTo(e.target.value)}}><option value="">None</option>{TEAM.map(function(m){return <option key={m.name} value={m.name}>{m.name}</option>})}</select></div><div className="mf"><label>Due Date</label><input type="date" value={dueDate} onChange={function(e){sDueDate(e.target.value)}}/></div></div>
      <div className="mf"><label>Priority</label><div className="ro">{[["low","Low"],["normal","Normal"],["high","High"]].map(function(p){return <span key={p[0]} className={"rop"+(priority===p[0]?" ac":"")} onClick={function(){sPriority(p[0])}}>{p[1]}</span>})}</div></div>
      <div className="mf"><label>Recurrence</label><div className="ro">{[["none","This day only"],["weekdays","Every weekday"],["custom","Custom days"],["weekly","Weekly"]].map(function(pair){return <span key={pair[0]} className={"rop"+(rec===pair[0]?" ac":"")} onClick={function(){sRec(pair[0])}}>{pair[1]}</span>})}</div>{rec==="custom"&&<div className="wdc">{DL.map(function(d,i){return <span key={i} className={"wdb"+(cd.includes(i)?" ck":"")} onClick={function(){sCd(function(p){return p.includes(i)?p.filter(function(x){return x!==i}):[].concat(p,[i])})}}>{d}</span>})}</div>}</div>
      <div className="mf"><label>Notes</label><textarea value={notes} onChange={function(e){sNotes(e.target.value)}} placeholder="Optional details..." rows={2}/></div>
      <div className="ma">{editTask&&<button className="btn bdd" onClick={function(){onDelete(editTask.id);onClose()}}>Delete</button>}<button className="btn bs" onClick={onClose}>Cancel</button><button className="btn bp" onClick={submit} disabled={!title.trim()||assignees.length===0}>{editTask?"Save":"Create Task"}</button></div>
    </div></div>
  );
}

function TaskDetails(props){
  var task=props.task,onClose=props.onClose,onEdit=props.onEdit,onToggle=props.onToggle;
  var prCol=task.priority==="high"?"#f87171":task.priority==="low"?"var(--tM)":"var(--aY)";
  var assignees=task.assignees||[task.assignee||"Unknown"];
  var reportM=task.reportTo?TEAM.find(function(m){return m.name===task.reportTo}):null;
  return(
    <div className="mo" onClick={onClose}><div className="md" onClick={function(e){e.stopPropagation()}} style={{width:440}}>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:20}}>
        <div className={"task-cb"+(task.done?" done":"")} onClick={function(){onToggle(task.id)}} style={{width:22,height:22,fontSize:12}}>{task.done?"✓":""}</div>
        <h3 style={{margin:0,textDecoration:task.done?"line-through":"none",opacity:task.done?0.5:1}}>{task.title}</h3>
        <span style={{marginLeft:"auto",fontSize:10,fontWeight:600,padding:"2px 10px",borderRadius:10,background:prCol+"20",color:prCol,textTransform:"uppercase"}}>{task.priority}</span>
      </div>
      <div className="ds"><div className="dsl">Assigned to</div><div className="da">{assignees.map(function(n){var m=TEAM.find(function(t){return t.name===n});return <span key={n} className="dac"><span className="dacd" style={{background:m?m.color:"#888"}}/>{n}</span>})}</div></div>
      {task.reportTo&&<div className="ds"><div className="dsl">Reports to</div><div className="da"><span className="dac"><span className="dacd" style={{background:reportM?reportM.color:"#888"}}/>{task.reportTo}</span></div></div>}
      <div className="ds"><div className="dsl">Due Date</div><div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:14,fontWeight:500}}>{new Date(task.dueDate+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"})}</div></div>
      {task.notes&&<div className="ds"><div className="dsl">Notes</div><div className="dn">{task.notes}</div></div>}
      <div style={{fontSize:11,color:"var(--tM)",marginTop:8}}>{"Created "+new Date(task.createdAt).toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</div>
      <div className="ma"><button className="btn bs" onClick={onClose}>Close</button><button className="btn bp" onClick={onEdit}>Edit Task</button></div>
    </div></div>
  );
}

export default function App(){
  var _cu=useState(function(){try{return localStorage.getItem("ps_currentUser")||""}catch(e){return""}}),currentUser=_cu[0],setCurrentUser=_cu[1];
  var _ev=useState([]),events=_ev[0],setEvents=_ev[1];
  var _av=useState([]),availability=_av[0],setAvailability=_av[1];
  var _sd=useState(localToday()),selectedDate=_sd[0],setSelectedDate=_sd[1];
  var _now=useState(new Date()),now=_now[0],setNow=_now[1];
  var _col1=useState(false),col1=_col1[0],setCol1=_col1[1];
  var _col2=useState(false),col2=_col2[0],setCol2=_col2[1];
  var _col3=useState(false),col3=_col3[0],setCol3=_col3[1];
  var _ms=useState(null),ms=_ms[0],setMs=_ms[1];
  var _am=useState(false),am=_am[0],setAm=_am[1];
  var _au=useState(null),au=_au[0],setAu=_au[1];
  var _mode=useState("events"),mode=_mode[0],setMode=_mode[1];
  var _newMenu=useState(false),newMenu=_newMenu[0],setNewMenu=_newMenu[1];
  var _tasks=useState([]),tasks=_tasks[0],setTasks=_tasks[1];
  var _taskModal=useState(null),taskModal=_taskModal[0],setTaskModal=_taskModal[1];
  var _taskView=useState(null),taskView=_taskView[0],setTaskView=_taskView[1];
  var _showTasks=useState(true),showTasks=_showTasks[0],setShowTasks=_showTasks[1];
  var _htz=useState({}),htz=_htz[0],setHtz=_htz[1];
  var _dg=useState(null),dg=_dg[0],setDg=_dg[1];
  var _ap=useState(null),ap=_ap[0],setAp=_ap[1];
  var _person=useState(""),person=_person[0],setPerson=_person[1];
  var _aDay=useState(selectedDate),aDay=_aDay[0],setADay=_aDay[1];
  var dr=useRef(null);
  var gridScrollRef=useRef(null);
  var _notifOpen=useState(false),_notifOpen0=_notifOpen[0],setNotifOpen=_notifOpen[1];
  var _search=useState(""),_search0=_search[0],setSearch=_search[1];
  var _exportMenu=useState(false),exportMenu=_exportMenu[0],setExportMenu=_exportMenu[1];
  var _toast=useState(""),toast=_toast[0],setToast=_toast[1];
  var _userTZ=useState(function(){try{return localStorage.getItem("ps_userTZ")||TZS[0].zone}catch(e){return TZS[0].zone}}),userTZ=_userTZ[0],setUserTZ=_userTZ[1];
  var _taskFilter=useState(function(){try{return localStorage.getItem("ps_taskFilter")||""}catch(e){return""}}),taskFilter=_taskFilter[0],setTaskFilter=_taskFilter[1];
  useEffect(function(){try{localStorage.setItem("ps_currentUser",currentUser)}catch(e){}},[currentUser]);
  useEffect(function(){try{localStorage.setItem("ps_userTZ",userTZ)}catch(e){}},[userTZ]);
  useEffect(function(){try{localStorage.setItem("ps_taskFilter",taskFilter)}catch(e){}},[taskFilter]);
  var _splitPct=useState(70),splitPct=_splitPct[0],setSplitPct=_splitPct[1];
  var splitRef=useRef(null);
  var splitDragging=useRef(false);
  function onSplitDown(e){e.preventDefault();splitDragging.current=true;var container=e.target.parentElement;function onMove(ev){if(!splitDragging.current)return;var rect=container.getBoundingClientRect();var pct=((ev.clientX-rect.left)/rect.width)*100;setSplitPct(Math.max(25,Math.min(75,pct)))}function onUp(){splitDragging.current=false;window.removeEventListener("mousemove",onMove);window.removeEventListener("mouseup",onUp)}window.addEventListener("mousemove",onMove);window.addEventListener("mouseup",onUp)}

  var _gridRowH=useState(44),gridRowH=_gridRowH[0],setGridRowH=_gridRowH[1];
  var _calH=useState(420),calH=_calH[0],setCalH=_calH[1];
  function onGridResizeDown(e){e.preventDefault();var startY=e.clientY;var startH=gridRowH;function onMove(ev){var diff=ev.clientY-startY;var visibleTZ=TZS.filter(function(_,i){return!htz[i]}).length||1;setGridRowH(Math.max(40,startH+diff/visibleTZ))}function onUp(){window.removeEventListener("mousemove",onMove);window.removeEventListener("mouseup",onUp)}window.addEventListener("mousemove",onMove);window.addEventListener("mouseup",onUp)}
  function onCalResizeDown(e){e.preventDefault();var startY=e.clientY;var startH=calH;function onMove(ev){var diff=ev.clientY-startY;setCalH(Math.max(120,startH+diff))}function onUp(){window.removeEventListener("mousemove",onMove);window.removeEventListener("mouseup",onUp)}window.addEventListener("mousemove",onMove);window.addEventListener("mouseup",onUp)}

  useEffect(function(){var id=setInterval(function(){setNow(new Date())},15000);return function(){clearInterval(id)}},[]);
  useEffect(function(){if(gridScrollRef.current){var frac=ns[0]||0;var scrollTarget=gridScrollRef.current.scrollWidth*frac-gridScrollRef.current.clientWidth/2;gridScrollRef.current.scrollLeft=Math.max(0,scrollTarget)}},[]);
  // Firestore real-time listeners
  useEffect(function(){
    var unsub=onSnapshot(collection(db,"events"),function(snap){
      var items=[];snap.forEach(function(d){items.push(Object.assign({id:d.id},d.data()))});
      setEvents(items);
    });return unsub;
  },[]);
  useEffect(function(){
    var unsub=onSnapshot(collection(db,"tasks"),function(snap){
      var items=[];snap.forEach(function(d){items.push(Object.assign({id:d.id},d.data()))});
      setTasks(items);
    });return unsub;
  },[]);
  useEffect(function(){
    var unsub=onSnapshot(collection(db,"availability"),function(snap){
      var items=[];snap.forEach(function(d){items.push(Object.assign({id:d.id},d.data()))});
      setAvailability(items);
    });return unsub;
  },[]);
  function showToast(msg){setToast(msg);setTimeout(function(){setToast("")},2000)}

  function addEvent(e){addDoc(collection(db,"events"),Object.assign({},e,{confirmed:[],comments:[]}))}
  function updateEvent(id,u){updateDoc(doc(db,"events",id),u)}
  function deleteEvent(id){deleteDoc(doc(db,"events",id))}
  function confirmEvent(id,nm){var ev=events.find(function(e){return e.id===id});if(!ev)return;var c=(ev.confirmed||[]).filter(function(n){return n!==nm});c.push(nm);updateDoc(doc(db,"events",id),{confirmed:c})}
  function unconfirmEvent(id,nm){var ev=events.find(function(e){return e.id===id});if(!ev)return;updateDoc(doc(db,"events",id),{confirmed:(ev.confirmed||[]).filter(function(n){return n!==nm})})}
  function addComment(id,nm,text){var ev=events.find(function(e){return e.id===id});if(!ev)return;updateDoc(doc(db,"events",id),{comments:(ev.comments||[]).concat([{by:nm,text:text,at:new Date().toISOString()}])})}
  function addAvail(a){addDoc(collection(db,"availability"),Object.assign({},a))}
  function rmAvail(id){deleteDoc(doc(db,"availability",id))}
  function clearMyAvail(){if(confirm("Clear ALL your availability entries? This cannot be undone.")){availability.filter(function(a){return a.user===currentUser}).forEach(function(a){deleteDoc(doc(db,"availability",a.id))})}}
  function addTask(t){addDoc(collection(db,"tasks"),Object.assign({},t,{done:false,createdAt:new Date().toISOString()}))}
  function updateTask(id,u){updateDoc(doc(db,"tasks",id),u)}
  function toggleTask(id){var t=tasks.find(function(x){return x.id===id});if(!t)return;updateDoc(doc(db,"tasks",id),{done:!t.done})}
  function deleteTask(id){deleteDoc(doc(db,"tasks",id))}

  var dAv=useMemo(function(){return availability.filter(function(a){return avMatch(a,selectedDate)})},[availability,selectedDate]);
  var dEv=useMemo(function(){return events.filter(function(e){return evMatch(e,selectedDate)})},[events,selectedDate]);
  var uaB=useMemo(function(){var r={};TEAM.forEach(function(m){r[m.name]=[]});dAv.forEach(function(a){if(a.status==="available"&&r[a.user])r[a.user].push({s:t2s(a.startTime),e:t2s(a.endTime)})});return r},[dAv]);
  var sMap=useMemo(function(){var m=[];for(var i=0;i<SLOTS;i++)m.push([]);dAv.forEach(function(a){if(a.status!=="available")return;var s=t2s(a.startTime),e=t2s(a.endTime);for(var i=s;i<e&&i<SLOTS;i++){if(m[i].indexOf(a.user)===-1)m[i].push(a.user)}});return m},[dAv]);

  var smd=function(ti,s,e){e.preventDefault();dr.current={ti:ti,s0:s,s1:s};setDg({ti:ti,s0:s,s1:s})};
  var sme=function(ti,s){if(dr.current&&dr.current.ti===ti){dr.current.s1=s;setDg({ti:dr.current.ti,s0:dr.current.s0,s1:s})}};
  var mu=useCallback(function(e){if(!dr.current)return;var ti=dr.current.ti,s0=dr.current.s0,s1=dr.current.s1;var mn=Math.min(s0,s1),mx=Math.max(s0,s1);if(mode==="availability"&&au){setAp({x:e.clientX,y:e.clientY,startSlot:mn,endSlot:mx,activeUser:au})}else{setMs({type:"create",defaults:{defaultStart:s2t(mn),defaultEnd:s2t(mx+1),defaultTZ:TZS[ti].zone}})}dr.current=null;setDg(null)},[mode,au]);
  useEffect(function(){window.addEventListener("mouseup",mu);return function(){window.removeEventListener("mouseup",mu)}},[mu]);

  var ns=useMemo(function(){return TZS.map(function(t){var hm=hmTZ(now,t.zone);return(hm.hour*60+hm.minute)/(24*60)})},[now]);
  var evTZ=useCallback(function(ti){var tz=TZS[ti];return dEv.map(function(ev){var s=new Date(ev.startISO),e=new Date(ev.endISO);var sH=hmTZ(s,tz.zone),eH=hmTZ(e,tz.zone);var m=TEAM.find(function(x){return x.name===ev.organizer});var sf=(sH.hour*60+sH.minute)/(24*60);var ef=(eH.hour*60+eH.minute)/(24*60);if(ef<=sf)ef=1;if(ef>1)ef=1;return Object.assign({},ev,{sf:sf,ef:ef,color:m?m.color:"#888"})})},[dEv]);
  var hls=useMemo(function(){return Array.from({length:24},function(_,i){return(i%12||12)+(i<12?"AM":"PM")})},[]);
  var sdf=useMemo(function(){return new Date(selectedDate+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"})},[selectedDate]);

  // Calendar
  var sd=new Date(selectedDate+"T12:00:00");
  var _vy=useState(sd.getFullYear()),vy=_vy[0],sVy=_vy[1];
  var _vm=useState(sd.getMonth()),vm=_vm[0],sVm=_vm[1];
  var cdays=useMemo(function(){return monthDays(vy,vm)},[vy,vm]);
  var cmonth=new Date(vy,vm).toLocaleDateString("en-US",{month:"long",year:"numeric"});
  var td=localToday();
  var dots=useCallback(function(ds){var e=events.filter(function(ev){return evMatch(ev,ds)});var names=[];e.forEach(function(ev){if(names.indexOf(ev.organizer)===-1)names.push(ev.organizer)});var cols=names.slice(0,3).map(function(o){var m=TEAM.find(function(t){return t.name===o});return m?m.color:"#888"});var hasTasks=tasks.some(function(t){return taskMatch(t,ds)&&!t.done});if(hasTasks)cols.push("#38bdf8");return cols.slice(0,4)},[events,tasks]);

  // Weekly
  var _wkView=useState("agenda"),wkView=_wkView[0],setWkView=_wkView[1];
  var week=useMemo(function(){return weekDates(selectedDate)},[selectedDate]);
  var wkItems=useMemo(function(){if(!person)return[];
    var ev=events.filter(function(e){return evMatch(e,aDay)&&(e.organizer===person||(e.invitees||[]).indexOf(person)!==-1)}).map(function(e){var fm=TEAM.find(function(m){return m.name===e.organizer});return{type:"event",id:e.id,eventObj:e,title:e.title,start:e.startISO.slice(11,16),end:e.endISO.slice(11,16),startISO:e.startISO,endISO:e.endISO,color:fm?fm.color:"#888"}});
    var av=availability.filter(function(a){return avMatch(a,aDay)&&a.user===person}).map(function(a){var fm=TEAM.find(function(m){return m.name===person});return{type:"avail",title:"Available",start:a.startTime,end:a.endTime,color:fm?fm.color:"#4ade80"}});
    return ev.concat(av).sort(function(a,b){return a.start<b.start?-1:1})},[person,aDay,events,availability]);
  var agendaItems=useMemo(function(){if(!person)return[];
    return week.map(function(d){var dt=new Date(d+"T12:00:00");var dayLabel=dt.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"});
      var ev=events.filter(function(e){return evMatch(e,d)&&(e.organizer===person||(e.invitees||[]).indexOf(person)!==-1)}).map(function(e){var fm=TEAM.find(function(m){return m.name===e.organizer});return{type:"event",id:e.id,eventObj:e,title:e.title,start:e.startISO.slice(11,16),end:e.endISO.slice(11,16),startISO:e.startISO,endISO:e.endISO,color:fm?fm.color:"#888"}});
      var av=availability.filter(function(a){return avMatch(a,d)&&a.user===person}).map(function(a){var fm=TEAM.find(function(m){return m.name===person});return{type:"avail",title:"Available",start:a.startTime,end:a.endTime,color:fm?fm.color:"#4ade80"}});
      var tk=tasks.filter(function(t){return taskMatch(t,d)&&(t.assignees||[]).indexOf(person)!==-1}).map(function(t){return{type:"task",id:t.id,taskObj:t,title:t.title,start:"00:00",end:"00:00",color:"#38bdf8",done:t.done}});
      var items=ev.concat(av).concat(tk).sort(function(a,b){return a.start<b.start?-1:1});
      return{date:d,label:dayLabel,isToday:d===td,items:items}})
  },[person,week,events,availability,tasks,td]);

  // Who's free now
  var freeNow=useMemo(function(){var todayStr=localToday();var nowSlot=Math.floor((now.getHours()*60+now.getMinutes())/15);var todayAv=availability.filter(function(a){return avMatch(a,todayStr)});return TEAM.filter(function(m){return todayAv.some(function(a){return a.user===m.name&&a.status==="available"&&t2s(a.startTime)<=nowSlot&&t2s(a.endTime)>nowSlot})})},[availability,now]);

  // Calendar events + tasks for selected date
  var calEvents=useMemo(function(){return events.filter(function(e){return evMatch(e,selectedDate)}).sort(function(a,b){return a.startISO<b.startISO?-1:1})},[events,selectedDate]);
  var calTasks=useMemo(function(){return tasks.filter(function(t){return taskMatch(t,selectedDate)})},[tasks,selectedDate]);

  // Feature 4: Notifications
  var notifications=useMemo(function(){var items=[];var todayStr=localToday();tasks.forEach(function(t){if(!t.done&&t.dueDate<todayStr&&(!t.recurrenceRule||t.recurrenceRule==="none")){items.push({type:"overdue",text:"Overdue: "+t.title+" (due "+t.dueDate+")",task:t})}});var nowMs=now.getTime();events.forEach(function(ev){var sMs=new Date(ev.startISO).getTime();var diff=sMs-nowMs;if(diff>0&&diff<=15*60*1000){items.push({type:"soon",text:"Starting soon: "+ev.title+" in "+Math.ceil(diff/60000)+"min",event:ev})}});return items},[tasks,events,now]);

  // Feature 5: Search results
  var searchResults=useMemo(function(){if(!_search0||_search0.trim().length<1)return[];var q=_search0.toLowerCase();var res=[];events.forEach(function(ev){var hay=(ev.title+" "+ev.organizer+" "+(ev.invitees||[]).join(" ")+" "+(ev.notes||"")).toLowerCase();if(hay.indexOf(q)!==-1)res.push({type:"event",item:ev,title:ev.title,sub:ev.organizer})});tasks.forEach(function(t){var hay=(t.title+" "+(t.assignees||[]).join(" ")+" "+(t.notes||"")).toLowerCase();if(hay.indexOf(q)!==-1)res.push({type:"task",item:t,title:t.title,sub:(t.assignees||[]).join(", ")})});return res.slice(0,12)},[_search0,events,tasks]);

  // Welcome screen for first-time users
  function handleWelcome(name,tz){setCurrentUser(name);setUserTZ(tz);setPerson(name)}
  if(!currentUser){
    return(
      <div>
        <style>{styles}</style>
        <div className="app" style={{display:"flex",alignItems:"center",justifyContent:"center",minHeight:"100vh"}}>
          <div style={{background:"var(--bg2)",border:"1px solid var(--bdL)",borderRadius:"var(--r)",padding:36,width:420,maxWidth:"90vw",boxShadow:"var(--shL)",textAlign:"center"}}>
            <div style={{fontSize:40,marginBottom:12}}>🕐</div>
            <h2 style={{color:"var(--aB)",marginBottom:4,fontSize:22}}>Welcome to Practice Scheduler</h2>
            <p style={{color:"var(--tM)",fontSize:13,marginBottom:28}}>Let's set you up so your team knows who you are.</p>
            <div className="mf" style={{textAlign:"left",marginBottom:20}}>
              <label>Who are you?</label>
              <div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:8}}>
                {TEAM.map(function(m){return <div key={m.name} id={"wu-"+m.name} onClick={function(){
                  document.querySelectorAll("[id^=wu-]").forEach(function(el){el.style.borderColor="var(--bdL)";el.style.background="var(--bg3)"});
                  var el=document.getElementById("wu-"+m.name);el.style.borderColor=m.color;el.style.background=m.color+"15";
                  document.getElementById("wu-selected").value=m.name;
                }} style={{flex:"1 1 calc(50% - 4px)",padding:"12px 16px",borderRadius:"var(--rx)",border:"2px solid var(--bdL)",background:"var(--bg3)",cursor:"pointer",display:"flex",alignItems:"center",gap:10,transition:"var(--tr)"}}>
                  <span style={{width:12,height:12,borderRadius:"50%",background:m.color,flexShrink:0}}/>
                  <span style={{fontWeight:600,fontSize:14}}>{m.name}</span>
                </div>})}
              </div>
              <input type="hidden" id="wu-selected" defaultValue=""/>
            </div>
            <div className="mf" style={{textAlign:"left",marginBottom:24}}>
              <label>Your Timezone</label>
              <select id="wu-tz" defaultValue={TZS[0].zone} style={{width:"100%",padding:"10px 14px",background:"var(--bg3)",border:"1px solid var(--bdL)",borderRadius:"var(--rx)",color:"var(--t1)",fontFamily:"inherit",fontSize:14,cursor:"pointer",marginTop:8}}>
                {TZS.map(function(t){return <option key={t.zone} value={t.zone}>{t.label+" ("+t.abbr+")"}</option>})}
              </select>
            </div>
            <button className="btn bp" style={{width:"100%",padding:"12px",fontSize:15,borderRadius:20}} onClick={function(){
              var name=document.getElementById("wu-selected").value;
              var tz=document.getElementById("wu-tz").value;
              if(!name){alert("Please select your name!");return}
              handleWelcome(name,tz);
            }}>Get Started</button>
          </div>
        </div>
      </div>
    );
  }

  return(
    <div>
      <style>{styles}</style>
      <div className="app">
        <div className="tb">
          <div className="tb-logo">Practice <span>Scheduler</span></div>
          <div className="nb-wrap">
            <button className="btn bp" style={{padding:"8px 18px",fontSize:13,borderRadius:20,display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap"}} onClick={function(){setNewMenu(!newMenu)}}>+ New</button>
            {newMenu&&<div><div style={{position:"fixed",inset:0,zIndex:149}} onClick={function(){setNewMenu(false)}}/><div className="nb-dd">
              <div className="nb-item" onClick={function(){setNewMenu(false);setMs({type:"create",defaults:{}})}}><div className="nb-ic" style={{background:"rgba(245,217,126,0.15)",color:"var(--aY)"}}>E</div><div><div>New Event</div><div className="nb-desc">Schedule a meeting or practice</div></div></div>
              <div className="nb-item" onClick={function(){setNewMenu(false);setAm(true)}}><div className="nb-ic" style={{background:"rgba(74,222,128,0.1)",color:"#4ade80"}}>A</div><div><div>Set Availability</div><div className="nb-desc">Mark when you are free</div></div></div>
              {availability.some(function(a){return a.user===currentUser})&&<div className="nb-item" onClick={function(){setNewMenu(false);clearMyAvail()}}><div className="nb-ic" style={{background:"rgba(239,68,68,0.1)",color:"#f87171"}}>✕</div><div><div>Clear My Availability</div><div className="nb-desc">Remove all your availability</div></div></div>}
              <div className="nb-item" onClick={function(){setNewMenu(false);setTaskModal(true)}}><div className="nb-ic" style={{background:"rgba(56,189,248,0.1)",color:"#38bdf8"}}>T</div><div><div>New Task</div><div className="nb-desc">Add a to-do for the team</div></div></div>
            </div></div>}
          </div>
          <div className="search-wrap">
            <span className="search-icon">&#x1F50D;</span>
            <input className="search-input" placeholder="Search events, tasks..." value={_search0} onChange={function(e){setSearch(e.target.value)}}/>
            {searchResults.length>0&&<div className="search-results">{searchResults.map(function(r,i){return <div key={i} className="search-item" onClick={function(){setSearch("");if(r.type==="event"){setMs({type:"details",event:r.item})}else{setTaskView(r.item)}}}><span className="search-type" style={{background:r.type==="event"?"rgba(245,217,126,0.15)":"rgba(56,189,248,0.1)",color:r.type==="event"?"var(--aY)":"#38bdf8"}}>{r.type}</span><div style={{flex:1,minWidth:0}}><div style={{fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.title}</div><div style={{fontSize:10,color:"var(--tM)"}}>{r.sub}</div></div></div>})}</div>}
          </div>
          {freeNow.length>0&&<div style={{display:"flex",alignItems:"center",gap:8,padding:"4px 14px",background:"rgba(74,222,128,0.08)",border:"1px solid rgba(74,222,128,0.25)",borderRadius:20,whiteSpace:"nowrap"}}><span style={{width:8,height:8,borderRadius:"50%",background:"#4ade80",display:"inline-block",animation:"pulse 2s infinite"}}></span><span style={{fontSize:12,fontWeight:600,color:"#4ade80"}}>{freeNow.length+" free now"}</span><span style={{display:"flex",gap:3}}>{freeNow.slice(0,4).map(function(m){return <span key={m.name} style={{width:7,height:7,borderRadius:"50%",background:m.color}} title={m.name}/>})}</span></div>}
          <div className="export-wrap">
            <button className="xb" onClick={function(){setExportMenu(!exportMenu)}} title="Export/Share" style={{fontSize:12}}>&#8599;</button>
            {exportMenu&&<div><div style={{position:"fixed",inset:0,zIndex:149}} onClick={function(){setExportMenu(false)}}/><div className="export-dd">
              <div className="export-item" onClick={function(){setExportMenu(false);var lines=["Schedule for "+sdf,""];dEv.forEach(function(ev){lines.push(ev.startISO.slice(11,16)+" - "+ev.endISO.slice(11,16)+" | "+ev.title+" ("+ev.organizer+")")});calTasks.forEach(function(t){lines.push("[Task] "+t.title+(t.done?" (done)":""))});navigator.clipboard.writeText(lines.join("\n")).then(function(){showToast("Schedule copied!")})}}>Copy today's schedule</div>
              <div className="export-item" onClick={function(){setExportMenu(false);var ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//PracticeScheduler//EN"];dEv.forEach(function(ev){ics.push("BEGIN:VEVENT");ics.push("UID:"+ev.id);ics.push("DTSTART:"+ev.startISO.replace(/[-:]/g,""));ics.push("DTEND:"+ev.endISO.replace(/[-:]/g,""));ics.push("SUMMARY:"+ev.title);ics.push("ORGANIZER:"+ev.organizer);ics.push("END:VEVENT")});ics.push("END:VCALENDAR");var blob=new Blob([ics.join("\r\n")],{type:"text/calendar"});var url=URL.createObjectURL(blob);var a=document.createElement("a");a.href=url;a.download="schedule-"+selectedDate+".ics";document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);showToast("ICS file downloaded!")}}>Export as .ics</div>
              <div className="export-item" onClick={function(){setExportMenu(false);navigator.clipboard.writeText(window.location.href).then(function(){showToast("Link copied!")})}}>Share link</div>
            </div></div>}
          </div>
          {(function(){var cm=TEAM.find(function(m){return m.name===currentUser});return <div style={{display:"flex",alignItems:"center",gap:6,padding:"4px 12px",background:"var(--bg3)",border:"1px solid var(--bdL)",borderRadius:20,cursor:"pointer",position:"relative"}} onClick={function(){if(confirm("Switch user? This will take you back to the welcome screen.")){localStorage.removeItem("ps_currentUser");setCurrentUser("")}}} title="Click to switch user"><span style={{width:8,height:8,borderRadius:"50%",background:cm?cm.color:"#888"}}></span><span style={{fontSize:11,fontWeight:600,color:cm?cm.color:"var(--t2)"}}>{currentUser}</span></div>})()}
          <select value={userTZ} onChange={function(e){setUserTZ(e.target.value)}} style={{padding:"4px 8px",background:"var(--bg3)",border:"1px solid var(--bdL)",borderRadius:16,color:"var(--aY)",fontSize:11,fontWeight:600,fontFamily:"inherit",cursor:"pointer",outline:"none"}} title="Your timezone">{TZS.map(function(t){return <option key={t.zone} value={t.zone}>{t.abbr}</option>})}</select>
          <div className="tb-clk">{TZS.map(function(t,i){var items=[];if(i>0)items.push(<div className="clk-d" key={t.zone+"d"} style={{width:1,height:28,background:"rgba(255,255,255,0.1)"}}/>);items.push(<div className="clk" key={t.zone}><span className="clk-l">{t.label}</span><span className="clk-t">{f12(now,t.zone)}</span></div>);return items})}</div>
        </div>
        {notifications.length>0&&<div>
          <div className={"notif-bar"+(notifications.some(function(n){return n.type==="overdue"})?" has-overdue":"")} onClick={function(){setNotifOpen(!_notifOpen0)}}>
            <span className="notif-badge" style={{background:notifications.some(function(n){return n.type==="overdue"})?"#ef4444":"#f59e0b"}}>{notifications.length}</span>
            <span style={{fontSize:13,fontWeight:600,color:notifications.some(function(n){return n.type==="overdue"})?"#f87171":"#fbbf24"}}>{notifications.length+" notification"+(notifications.length>1?"s":"")}</span>
            <button className="notif-dismiss" onClick={function(e){e.stopPropagation();setNotifOpen(false)}}>{_notifOpen0?"Collapse":"Expand"}</button>
          </div>
          {_notifOpen0&&<div className="notif-items">{notifications.map(function(n,i){return <div key={i} className="notif-item" style={{borderLeftColor:n.type==="overdue"?"#ef4444":"#f59e0b",cursor:"pointer"}} onClick={function(){if(n.task)setTaskView(n.task);if(n.event)setMs({type:"details",event:n.event})}}><span style={{fontSize:12,fontWeight:600,color:n.type==="overdue"?"#f87171":"#fbbf24"}}>{n.type==="overdue"?"!":"~"}</span><span style={{fontSize:12,color:"var(--t2)"}}>{n.text}</span></div>})}</div>}
        </div>}
        <div className="mc">
          {/* TIMEZONE GRID */}
          <div className="w">
            <div className="wh" onClick={function(){setCol1(!col1)}}><h2><span className="ic"/> 24-Hour Timezone Grid</h2><button className="xb">{col1?"▼":"▲"}</button></div>
            <div className={"wb "+(col1?"cl":"ex")} style={{maxHeight:col1?0:2500}}>
              <div className="gc"><div style={{display:"flex",alignItems:"center",gap:8}}><button className="cnbt" onClick={function(){setSelectedDate(shiftDate(selectedDate,-1))}} style={{minWidth:28,height:28,fontSize:12,padding:0}}>‹</button><button className="cnbt" onClick={function(){setSelectedDate(localToday())}} style={{height:28,fontSize:11,padding:"0 10px"}}>Today</button><button className="cnbt" onClick={function(){setSelectedDate(shiftDate(selectedDate,1))}} style={{minWidth:28,height:28,fontSize:12,padding:0}}>›</button></div><span className="dd">{sdf}</span><div className="cr"><div className="mt"><button className={"mtb"+(mode==="events"?" ac":"")} onClick={function(){setMode("events");setAu(null)}}>Events</button><button className={"mtb"+(mode==="availability"?" ac":"")} onClick={function(){setMode("availability")}}>Availability</button></div><button className={"mtb"+(showTasks?" ac":"")} onClick={function(){setShowTasks(!showTasks)}} style={{border:"1px solid "+(showTasks?"rgba(56,189,248,0.4)":"var(--bdL)"),borderRadius:18,padding:"4px 12px",fontSize:11,fontWeight:600,cursor:"pointer",background:showTasks?"rgba(56,189,248,0.1)":"transparent",color:showTasks?"#38bdf8":"var(--tM)",transition:"var(--tr)"}}>Tasks</button></div></div>
              {mode==="availability"&&<div style={{padding:"10px 24px",borderBottom:"1px solid var(--bd)",display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}><span style={{fontSize:11,color:"var(--tM)",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em"}}>Select yourself to drag-mark:</span><div className="tp">{TEAM.map(function(m){return <span key={m.name} className={"tpl"+(au===m.name?" ac":"")} style={{color:m.color,borderColor:au===m.name?m.color:"transparent"}} onClick={function(){setAu(au===m.name?null:m.name)}}>{m.name}</span>})}</div></div>}
              <div className="gw" ref={gridScrollRef}><div className="gg">
                <div className="hl">{hls.map(function(l,i){return <span className="hlb" key={i}>{l}</span>})}</div>
                {Object.values(htz).some(Boolean)&&<div className="rb"><span>Hidden:</span>{TZS.map(function(t,i){return htz[i]?<button key={i} className="rc" onClick={function(){setHtz(function(p){var n=Object.assign({},p);n[i]=false;return n})}}><span className="p">+</span>{t.label+" ("+t.abbr+")"}</button>:null})}<button className="ra" onClick={function(){setHtz({})}}>Show All</button></div>}
                {TZS.map(function(tz,ti){
                  if(htz[ti])return null;
                  var te=evTZ(ti);var pos=[];var so=te.slice().sort(function(a,b){return a.sf-b.sf});
                  so.forEach(function(ev){var r=0;pos.forEach(function(p){if(p.row===r&&ev.sf<p.ef&&ev.ef>p.sf)r++});pos.push(Object.assign({},ev,{row:r}))});
                  return(
                    <div className="tr" key={tz.zone} style={{minHeight:gridRowH}}>
                      <div className="tl"><div className="tlt"><div><div className="tln">{tz.label}</div><div className="tla">{tz.abbr}</div></div><button className="tcb" onClick={function(){setHtz(function(p){var n=Object.assign({},p);n[ti]=true;return n})}}>—</button></div></div>
                      <div className="sc"><div className="sm">
                        {Array.from({length:SLOTS},function(_,s){
                          return <div key={s} className={"sl"+(s/4>=9&&s/4<17?" whr":"")}
                            onMouseDown={function(e){smd(ti,s,e)}}
                            onMouseEnter={function(){sme(ti,s)}}
                            onDragOver={function(e){e.preventDefault()}}
                            onDrop={function(e){
                              e.preventDefault();
                              try{
                                var data=JSON.parse(e.dataTransfer.getData("text/plain"));
                                var evId=data.eventId;
                                var orig=events.find(function(x){return x.id===evId});
                                if(!orig)return;
                                var origStart=new Date(orig.startISO);
                                var origEnd=new Date(orig.endISO);
                                var durMs=origEnd.getTime()-origStart.getTime();
                                var newStartTime=s2t(s);
                                var dateStr=orig.startISO.slice(0,10);
                                var newStartISO=dateStr+"T"+newStartTime+":00";
                                var newEndMs=new Date(newStartISO).getTime()+durMs;
                                var ned=new Date(newEndMs);
                                var newEndISO=dateStr+"T"+String(ned.getHours()).padStart(2,"0")+":"+String(ned.getMinutes()).padStart(2,"0")+":00";
                                updateEvent(evId,{startISO:newStartISO,endISO:newEndISO});
                              }catch(ex){}
                            }}
                          />})}
                        {pos.map(function(ev){var cc=(ev.comments||[]).length;var leftPct=ev.sf*100;var widthPct=Math.max((ev.ef-ev.sf)*100,1.5);if(leftPct+widthPct>100)widthPct=100-leftPct;return <div key={ev.id+""+ti} className="ge" draggable="true" onDragStart={function(e){e.dataTransfer.setData("text/plain",JSON.stringify({eventId:ev.id,tzIndex:ti}));e.stopPropagation()}} style={{left:leftPct+"%",width:widthPct+"%",background:ev.color+"cc",top:(4+ev.row*22)+"px",height:"calc(100% - "+(8+ev.row*22)+"px)",cursor:"grab"}} onClick={function(e){e.stopPropagation();setMs({type:"details",event:ev})}}>{ev.title}{cc>0&&<span className="ccb">{cc}</span>}</div>})}
                        {dg&&dg.ti===ti&&<div className={"dp "+(mode==="availability"?"ad":"ed")} style={{left:(Math.min(dg.s0,dg.s1)/SLOTS)*100+"%",width:((Math.abs(dg.s1-dg.s0)+1)/SLOTS)*100+"%"}}/>}
                        <div className="ctl" style={{left:ns[ti]*100+"%"}}/>
                      </div></div>
                    </div>
                  );
                })}
                {showTasks&&tasks.filter(function(t){return taskMatch(t,selectedDate)}).length>0&&<div>
                  <div className="ash" style={{background:"rgba(56,189,248,0.02)"}}><div className="ast" style={{color:"#38bdf8"}}><span style={{width:8,height:8,borderRadius:"50%",background:"#38bdf8",display:"inline-block"}}/>Tasks Due Today</div></div>
                  {tasks.filter(function(t){return taskMatch(t,selectedDate)}).map(function(t){var assignees=t.assignees||[];return <div key={t.id} className="task-item" style={{cursor:"pointer",paddingLeft:24}} onClick={function(){setTaskView(t)}}>
                    <div className={"task-cb"+(t.done?" done":"")} style={{pointerEvents:"none"}}>{t.done?"✓":""}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div className={"task-txt"+(t.done?" done":"")}>{t.title}</div>
                      <div style={{fontSize:10,color:"var(--tM)",marginTop:1,display:"flex",alignItems:"center",gap:4,flexWrap:"wrap"}}>
                        {assignees.length>0&&<span style={{display:"flex",alignItems:"center",gap:3}}>{assignees.map(function(n){var m=TEAM.find(function(x){return x.name===n});return <span key={n} style={{display:"inline-flex",alignItems:"center",gap:2}}><span style={{width:6,height:6,borderRadius:"50%",background:m?m.color:"#888",flexShrink:0}}/><span style={{color:m?m.color:"#888"}}>{n}</span></span>})}</span>}
                        {t.reportTo&&<span style={{opacity:0.7}}>{"→ "+t.reportTo}</span>}
                      </div>
                    </div>
                    {(function(){var prCol=t.priority==="high"?"#f87171":t.priority==="low"?"var(--tM)":"var(--aY)";return <span style={{fontSize:9,fontWeight:600,padding:"1px 6px",borderRadius:8,background:prCol+"20",color:prCol,textTransform:"uppercase"}}>{t.priority}</span>})()}
                  </div>})}
                </div>}
                {mode==="availability"&&<div>
                  <div className="ash"><div className="ast">Team Availability</div>{au&&<div className="asdh">{"Drag on the grid above to mark "+au+"'s hours"}</div>}</div>
                  {TEAM.map(function(m){var bl=uaB[m.name]||[];return <div className="apr" key={m.name}><div className="apl"><span className="apd" style={{background:m.color}}/><span className="apn" style={{color:m.color}}>{m.name}</span></div><div className="aps">{Array.from({length:SLOTS},function(_,s){return <div key={s} className="ape"/>})}{bl.map(function(b,i){return <div key={i} className="apb" style={{left:(b.s/SLOTS)*100+"%",width:((b.e-b.s)/SLOTS)*100+"%",background:m.color+"40",borderLeft:"3px solid "+m.color}}>{m.name}</div>})}</div></div>})}
                  <div className="olr"><div className="oll">OVERLAP</div><div className="ols">{Array.from({length:SLOTS},function(_,s){var u=sMap[s];var c=u.length;var bg=c===0?"transparent":"rgba(74,222,128,"+(0.08+c/TEAM.length*0.5)+")";return <div key={s} className="olc" style={{background:bg}}>{c>0&&<div className="htt"><div className="httc">{c+"/"+TEAM.length+" available"}</div><div className="httn">{u.map(function(n){var mm=TEAM.find(function(t){return t.name===n});return <div key={n} className="httni"><span className="httnid" style={{background:mm?mm.color:"#888"}}/>{n}</div>})}</div></div>}</div>})}</div></div>
                </div>}
              </div></div>
              {dAv.length>0&&<div className="als"><div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}><div className="alt" style={{margin:0}}>{"Availability for "+new Date(selectedDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"})}</div>{dAv.some(function(a){return a.user===currentUser})&&<button style={{fontSize:10,padding:"3px 10px",borderRadius:12,border:"1px solid rgba(239,68,68,0.3)",background:"rgba(239,68,68,0.1)",color:"#f87171",cursor:"pointer",fontFamily:"inherit",fontWeight:600,marginLeft:"auto",whiteSpace:"nowrap"}} onClick={function(){if(confirm("Clear all your availability entries for this day?")){dAv.filter(function(a){return a.user===currentUser}).forEach(function(a){rmAvail(a.id)})}}}>Clear mine</button>}</div>{dAv.map(function(a){var m=TEAM.find(function(t){return t.name===a.user});var rl=!a.recurrenceRule||a.recurrenceRule==="none"?"Today":a.recurrenceRule==="weekdays"?"Weekdays":a.recurrenceRule==="weekly"?"Weekly":"Custom";var tzl=TZS.find(function(t){return t.zone===a.timezone});return <div className="ale" key={a.id}><span className="aled" style={{background:m?m.color:"#888"}}/><span className="alen" style={{color:m?m.color:"#888"}}>{a.user}</span><span className="alet">{s12(t2s(a.startTime))+" – "+s12(t2s(a.endTime))}</span>{tzl&&<span className="aler">{tzl.abbr}</span>}<span className="aler">{rl}</span><button className="alex" onClick={function(){rmAvail(a.id)}}>✕</button></div>})}</div>}
            </div>
            {ms&&ms.type==="details"&&<EventDetails event={ms.event} onClose={function(){setMs(null)}} onEdit={function(){setMs({type:"edit",event:ms.event})}} onConfirm={confirmEvent} onUnconfirm={unconfirmEvent} onAddComment={addComment}/>}
            {ms&&ms.type==="edit"&&<EventModal onClose={function(){setMs(null)}} editEvent={ms.event} allEvents={events} selectedDate={selectedDate} onAdd={addEvent} onUpdate={updateEvent} onDelete={deleteEvent}/>}
            {ms&&ms.type==="create"&&<EventModal onClose={function(){setMs(null)}} defaultStart={ms.defaults?ms.defaults.defaultStart:undefined} defaultEnd={ms.defaults?ms.defaults.defaultEnd:undefined} defaultTZ={ms.defaults?ms.defaults.defaultTZ:undefined} allEvents={events} selectedDate={selectedDate} onAdd={addEvent} onUpdate={updateEvent} onDelete={deleteEvent}/>}
            {am&&<AvailModal onClose={function(){setAm(false)}} selectedDate={selectedDate} onAdd={addAvail}/>}
            {ap&&<AvailPop x={ap.x} y={ap.y} startSlot={ap.startSlot} endSlot={ap.endSlot} activeUser={ap.activeUser} onClose={function(){setAp(null)}} selectedDate={selectedDate} onAdd={addAvail}/>}
          </div>

          {/* SIDE-BY-SIDE: WEEKLY SCHEDULE + CALENDAR */}
          <div>
            <div className="split-row" style={{height:calH,overflow:"hidden"}}>
              <div className="split-panel w" style={{width:col2?"48px":col3?"calc(100% - 60px)":splitPct+"%",overflow:col2?"hidden":"auto",transition:"width 0.3s ease",flexShrink:col2?0:1,position:"relative"}}>
                {col2?<div onClick={function(){setCol2(false)}} style={{cursor:"pointer",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{writingMode:"vertical-rl",textOrientation:"mixed",fontSize:13,fontWeight:600,color:"var(--aB)",letterSpacing:"0.05em",userSelect:"none",display:"flex",alignItems:"center",gap:8}}><span className="ic" style={{width:8,height:8,borderRadius:"50%",background:"var(--aY)",flexShrink:0}}/>Weekly Schedule <span style={{fontSize:11,color:"var(--tM)",fontWeight:400}}>▶</span></span></div>:<div className="wh" onClick={function(){setCol2(true)}} style={{whiteSpace:"nowrap"}}><h2><span className="ic"/> Weekly Schedule</h2><button className="xb">◀</button></div>}
                <div className={"wb "+(col2?"cl":"ex")} style={{maxHeight:col2?0:1200}}>
                  <div className="wkw">
                    <div className="wk-sel"><label>View schedule for:</label><div className="tp">{TEAM.map(function(m){return <span key={m.name} className={"tpl"+(person===m.name?" ac":"")} style={{color:m.color,borderColor:person===m.name?m.color:"transparent"}} onClick={function(){setPerson(person===m.name?"":m.name)}}>{m.name}</span>})}</div><div className="wk-toggle"><button className={"wk-togb"+(wkView==="overview"?" ac":"")} onClick={function(){setWkView("overview")}}>Overview</button><button className={"wk-togb"+(wkView==="agenda"?" ac":"")} onClick={function(){setWkView("agenda")}}>Agenda</button></div></div>
                    {person?<div>
                      {wkView==="overview"&&<div>
                        <div className="ov-grid">{week.map(function(d){var dt=new Date(d+"T12:00:00");var dayEv=events.filter(function(e){return evMatch(e,d)&&(e.organizer===person||(e.invitees||[]).indexOf(person)!==-1)});var dayAv=availability.filter(function(a){return avMatch(a,d)&&a.user===person});var isToday=d===td;var nowFrac=isToday?(now.getHours()*60+now.getMinutes())/(24*60):null;return <div key={d} className="ov-col" onClick={function(){setSelectedDate(d);setADay(d)}}><div className={"ov-dh"+(isToday?" today":"")}>{WF[dt.getDay()]+" "+dt.getDate()}</div><div className="ov-track">{dayAv.map(function(a,i){var s=t2s(a.startTime)/SLOTS*100,w=(t2s(a.endTime)-t2s(a.startTime))/SLOTS*100;var fm=TEAM.find(function(m){return m.name===person});return <div key={"a"+i} className="ov-blk" style={{left:s+"%",width:w+"%",background:(fm?fm.color:"#4ade80")+"30"}}/>})}{dayEv.map(function(e,i){var st=t2s(e.startISO.slice(11,16)),et=t2s(e.endISO.slice(11,16));var fm=TEAM.find(function(m){return m.name===e.organizer});return <div key={"e"+i} className="ov-blk" style={{left:(st/SLOTS*100)+"%",width:((et-st)/SLOTS*100)+"%",background:fm?fm.color:"#888",cursor:"pointer"}} title={e.title} onClick={function(ev){ev.stopPropagation();setMs({type:"details",event:e})}}/>})}{nowFrac!==null&&<div className="ov-now" style={{left:nowFrac*100+"%"}}/>}</div></div>})}</div>
                      </div>}
                      {wkView==="agenda"&&<div>
                        {agendaItems.map(function(day){return <div key={day.date} className="ag-day">
                          <div className={"ag-dh"+(day.isToday?" today":"")}><span className="ag-dot"/>{day.label}{day.items.length>0&&<span className="ag-cnt">{day.items.length+" item"+(day.items.length>1?"s":"")}</span>}</div>
                          {day.items.length===0&&<div className="ag-none">No events</div>}
                          {day.items.map(function(it,i){if(it.type==="task"){var ta=it.taskObj&&it.taskObj.assignees||[];return <div key={i} className="wk-block" style={{borderLeftColor:"#38bdf8",marginLeft:14,opacity:it.done?0.5:1}} onClick={function(){setTaskView(it.taskObj)}}><div className={"task-cb"+(it.done?" done":"")} onClick={function(e){e.stopPropagation();toggleTask(it.id)}} style={{width:16,height:16,fontSize:9}}>{it.done?"✓":""}</div><span className="wk-badge" style={{background:"rgba(56,189,248,0.1)",color:"#38bdf8"}}>Task</span><span className="wk-title" style={{textDecoration:it.done?"line-through":"none"}}>{it.title}</span>{ta.length>0&&<span style={{fontSize:10,color:"var(--tM)",display:"flex",alignItems:"center",gap:3,marginLeft:4}}>{ta.map(function(n){var m=TEAM.find(function(x){return x.name===n});return <span key={n} style={{display:"inline-flex",alignItems:"center",gap:2}}><span style={{width:5,height:5,borderRadius:"50%",background:m?m.color:"#888"}}/><span style={{color:m?m.color:"#888"}}>{n}</span></span>})}</span>}</div>}return <div key={i} className="wk-block" style={{borderLeftColor:it.color,marginLeft:14}} onClick={function(){if(it.type==="event"&&it.eventObj){setMs({type:"details",event:it.eventObj})}}}><span className="wk-bt">{it.type==="event"&&it.startISO?isoRangeInTZ(it.startISO,it.endISO,userTZ):s12(t2s(it.start))+" – "+s12(t2s(it.end))}</span><span className="wk-badge" style={{background:it.type==="event"?"rgba(245,217,126,0.15)":"rgba(74,222,128,0.1)",color:it.type==="event"?"var(--aY)":"#4ade80"}}>{it.type==="event"?"Event":"Available"}</span><span className="wk-title">{it.title}</span></div>})}
                        </div>})}
                      </div>}
                    </div>:<div className="wk-empty">Select a team member to view their weekly schedule</div>}
                  </div>
                </div>
              </div>

              {!col2&&!col3&&<div className="split-resizer" onMouseDown={onSplitDown}/>}

              <div className="split-panel w" style={{width:col3?"48px":col2?"calc(100% - 60px)":(100-splitPct)+"%",overflow:col3?"hidden":"auto",transition:"width 0.3s ease",flexShrink:col3?0:1,position:"relative"}}>
                {col3?<div onClick={function(){setCol3(false)}} style={{cursor:"pointer",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{writingMode:"vertical-rl",textOrientation:"mixed",fontSize:13,fontWeight:600,color:"var(--aB)",letterSpacing:"0.05em",userSelect:"none",display:"flex",alignItems:"center",gap:8}}><span className="ic" style={{width:8,height:8,borderRadius:"50%",background:"var(--aY)",flexShrink:0}}/>Calendar <span style={{fontSize:11,color:"var(--tM)",fontWeight:400}}>▶</span></span></div>:<div className="wh" onClick={function(){setCol3(true)}} style={{whiteSpace:"nowrap"}}><h2><span className="ic"/> Calendar</h2><button className="xb">◀</button></div>}
                <div className={"wb "+(col3?"cl":"ex")} style={{maxHeight:col3?0:900}}>
                  <div className="cc-c">
                    <div className="cc-nav"><h3>{cmonth}</h3><div className="cnb"><button className="cnbt" onClick={function(){setSelectedDate(td);sVy(new Date().getFullYear());sVm(new Date().getMonth())}}>Today</button><button className="cnbt" onClick={function(){if(vm===0){sVm(11);sVy(vy-1)}else sVm(vm-1)}}>‹</button><button className="cnbt" onClick={function(){if(vm===11){sVm(0);sVy(vy+1)}else sVm(vm+1)}}>›</button></div></div>
                    <div className="cg">
                      {WF.map(function(w){return <div className="cwd" key={w}>{w}</div>})}
                      {cdays.map(function(d,i){if(!d.cur)return <div key={i} className="cd empty"/>;var dt=dots(d.date);return <div key={i} className={"cd"+(d.date===selectedDate?" sel":"")+(d.date===td?" tod":"")} onClick={function(){setSelectedDate(d.date)}} onDoubleClick={function(){setSelectedDate(d.date);setMs({type:"create",defaults:{}})}}><span className="cdn">{d.day}</span>{dt.length>0&&<div className="cdt">{dt.map(function(c,j){return <span key={j} className="cdot" style={{background:c}}/>})}</div>}</div>})}
                    </div>
                  </div>
                  {(calEvents.length>0||calTasks.length>0)?<div className="cal-evlist">
                    <div className="cal-evlist-title">{"Events for "+new Date(selectedDate+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}</div>
                    {calEvents.map(function(ev){var m=TEAM.find(function(t){return t.name===ev.organizer});var col=m?m.color:"#888";return <div key={ev.id} className="cal-ev-item" style={{borderLeftColor:col}} onClick={function(){setMs({type:"details",event:ev})}}>
                      <span className="cal-ev-time">{isoRangeInTZ(ev.startISO,ev.endISO,userTZ)}</span>
                      <span className="cal-ev-title">{ev.title}</span>
                      <span className="cal-ev-org"><span className="cal-ev-dot" style={{background:col}}/>{ev.organizer}</span>
                      {(ev.confirmed||[]).length>0&&<span style={{fontSize:10,color:"#4ade80",fontWeight:600}}>{"✓ "+ev.confirmed.length}</span>}
                      {(ev.comments||[]).length>0&&<span style={{fontSize:10,color:"var(--aY)",fontWeight:600}}>{"💬 "+ev.comments.length}</span>}
                    </div>})}
                    {calTasks.map(function(t){var assignees=t.assignees||[];return <div key={t.id} className="cal-ev-item" style={{borderLeftColor:"#38bdf8",opacity:t.done?0.5:1,cursor:"pointer"}} onClick={function(){setTaskView(t)}}>
                      <div className={"task-cb"+(t.done?" done":"")} onClick={function(e){e.stopPropagation();toggleTask(t.id)}} style={{width:16,height:16,fontSize:9}}>{t.done?"✓":""}</div>
                      <span className="cal-ev-title" style={{textDecoration:t.done?"line-through":"none"}}>{t.title}</span>
                      <span style={{fontSize:10,color:"#38bdf8",fontWeight:600}}>Task</span>
                      <span style={{display:"flex",gap:2}}>{assignees.slice(0,3).map(function(n){var m=TEAM.find(function(x){return x.name===n});return <span key={n} style={{width:6,height:6,borderRadius:"50%",background:m?m.color:"#888"}} title={n}/>})}</span>
                    </div>})}
                  </div>:<div className="cal-no-ev">{"No events for "+new Date(selectedDate+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}</div>}
                </div>
              </div>
            </div>
            <div className="v-resizer" onMouseDown={onCalResizeDown}/>
          </div>

          {/* TASKS */}
          {tasks.length>0&&(function(){var filtered=taskFilter?tasks.filter(function(t){return taskVisibleTo(t,taskFilter)}):tasks;var remaining=filtered.filter(function(t){return!t.done}).length;return <div className="w">
            <div style={{padding:"12px 20px",borderBottom:"1px solid var(--bd)",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
              <span style={{width:8,height:8,borderRadius:"50%",background:"#38bdf8"}}/>
              <h2 style={{fontSize:16,fontWeight:600,margin:0}}>Tasks</h2>
              <span style={{fontSize:11,color:"var(--tM)",marginLeft:4}}>{remaining+" remaining"}</span>
              <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:6}}>
                <span style={{fontSize:10,color:"var(--tM)",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em"}}>Show:</span>
                <span className={"tpl"+(taskFilter===""?" ac":"")} style={{padding:"3px 10px",fontSize:10,color:taskFilter===""?"var(--aY)":"var(--t2)",borderColor:taskFilter===""?"var(--aY)":"transparent"}} onClick={function(){setTaskFilter("")}}>All</span>
                {TEAM.map(function(m){return <span key={m.name} className={"tpl"+(taskFilter===m.name?" ac":"")} style={{padding:"3px 10px",fontSize:10,color:m.color,borderColor:taskFilter===m.name?m.color:"transparent"}} onClick={function(){setTaskFilter(taskFilter===m.name?"":m.name)}}>{m.name}</span>})}
              </div>
            </div>
            {filtered.length===0?<div style={{padding:"16px 24px",fontSize:12,color:"var(--tM)",fontStyle:"italic"}}>{"No tasks for "+taskFilter}</div>:
            <div>{filtered.map(function(t){var assignees=t.assignees||[t.assignee||"Unknown"];var prCol=t.priority==="high"?"#f87171":t.priority==="low"?"var(--tM)":"var(--aY)";return <div key={t.id} className="task-item" style={{cursor:"pointer"}} onClick={function(){setTaskView(t)}}>
              <div className={"task-cb"+(t.done?" done":"")} onClick={function(e){e.stopPropagation();toggleTask(t.id)}}>{t.done?"✓":""}</div>
              <div style={{flex:1,minWidth:0}}>
                <div className={"task-txt"+(t.done?" done":"")}>{t.title}</div>
                {t.notes&&<div style={{fontSize:11,color:"var(--tM)",marginTop:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.notes}</div>}
              </div>
              <span style={{fontSize:10,fontWeight:600,padding:"2px 8px",borderRadius:10,background:prCol+"20",color:prCol,textTransform:"uppercase"}}>{t.priority}</span>
              <span style={{display:"flex",alignItems:"center",gap:3}}>{assignees.slice(0,4).map(function(n){var m=TEAM.find(function(x){return x.name===n});return <span key={n} style={{width:7,height:7,borderRadius:"50%",background:m?m.color:"#888"}} title={n}/>})}{assignees.length>0&&<span style={{fontSize:10,color:"var(--t2)",marginLeft:2}}>{assignees.length>1?assignees.length+" people":assignees[0]}</span>}</span>
              {t.reportTo&&<span style={{fontSize:9,color:"var(--tM)",display:"flex",alignItems:"center",gap:3}}>{"→"}{(function(){var rm=TEAM.find(function(x){return x.name===t.reportTo});return <span style={{width:6,height:6,borderRadius:"50%",background:rm?rm.color:"#888"}}/>})()}{t.reportTo}</span>}
              <span className="task-date">{t.dueDate}</span>
              <button className="task-del" onClick={function(e){e.stopPropagation();deleteTask(t.id)}}>✕</button>
            </div>})}</div>}
          </div>})()}

          {taskModal&&<TaskModal onClose={function(){setTaskModal(null)}} onAdd={addTask} onUpdate={updateTask} onDelete={deleteTask} selectedDate={selectedDate} editTask={taskModal===true?null:taskModal}/>}
          {taskView&&<TaskDetails task={taskView} onClose={function(){setTaskView(null)}} onEdit={function(){var t=taskView;setTaskView(null);setTaskModal(t)}} onToggle={toggleTask}/>}
        </div>
      </div>
      {toast&&<div className="toast">{toast}</div>}
    </div>
  );
}
