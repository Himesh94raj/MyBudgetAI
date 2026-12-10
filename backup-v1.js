"use strict";
document.getElementById("export-v1").addEventListener("click",()=>{
  const status=document.getElementById("export-status");
  try{
    const raw=localStorage.getItem("mybudgetai-v1");
    if(!raw){status.textContent="No original records are saved in this browser.";return;}
    const data=JSON.parse(raw);
    const url=URL.createObjectURL(new Blob([JSON.stringify({format:"mybudgetai",version:1,data},null,2)],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;
    link.download="mybudgetai-original-backup.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent="Backup downloaded. Keep it private.";
  }catch{status.textContent="Could not read original records in this browser.";}
});
