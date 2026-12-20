import React, { useState } from "react";
import { ArrowUpCircle, ShoppingCart, Snowflake, RefreshCw, Coins, Wrench, CircleHelp } from "lucide-react";

const icons={equip:Wrench,upgrade:ArrowUpCircle,buy:ShoppingCart,freeze:Snowflake,roll:RefreshCw,hold:Coins,check:CircleHelp};

export default function Operations({s, advice, patch, preview}) {
  const [editing,setEditing]=useState(false);
  const Icon=icons[advice?.kind] || CircleHelp;
  const input=(key,label,disabled=false)=>(
    <label>{label}
      <input type="number" min="0" inputMode="numeric" placeholder="未知"
        disabled={disabled} value={s[key]??""}
        onChange={e=>patch({[key]:e.target.value===""?null:Math.max(0,Math.floor(+e.target.value))})}/>
    </label>
  );
  return <div className="operation" data-action={advice?.kind}>
    <div className="op-head">
      <span>{preview?"预估操作":"建议操作"}</span>
      <span>资金 {s.gold??"?"}{advice?.balance!=null && advice.balance!==s.gold && " → "+advice.balance}</span>
    </div>
    <div className="op-title"><Icon size={23}/>{advice?.title || "正在比较操作…"}</div>
    <p>{advice?.reason}</p>
    <div className="op-stats">
      <span>刷新<strong>{s.refreshes>0?"免费 ×"+s.refreshes: s.refreshes===0&&s.refreshPrice!=null?s.refreshPrice+" 金":"待核对"}</strong></span>
      <span>冻结<strong>{s.frozen==null?"待核对":s.frozen?"已冻结":"未冻结"}</strong></span>
      <span>升本<strong>{s.maxLevel?"已满级":s.upgrade==null?"待核对":s.upgrade+" 金"}</strong></span>
    </div>
    <div className="op-foot">
      <span>{advice?.next!=null?"若不升本，下回合预计 "+advice.next+" 金":s.maxLevel?"调度中心已满级":"升本费用未知"}</span>
      <button aria-expanded={editing} onClick={()=>setEditing(!editing)}>{editing?"收起":"校正"}</button>
    </div>
    {editing && <div className="op-edit">
      {input("refreshes","免费次数")}
      {input("refreshPrice","付费刷新",s.refreshes>0)}
      {input("upgrade","升本费用",s.maxLevel)}
      <label>商店状态
        <select value={s.frozen==null?"":String(s.frozen)}
          onChange={e=>patch({frozen:e.target.value===""?null:e.target.value==="true"})}>
          <option value="">未确认</option><option value="false">未冻结</option><option value="true">已冻结</option>
        </select>
      </label>
      <label className="op-check"><input type="checkbox" checked={!!s.maxLevel}
        onChange={e=>patch({maxLevel:e.target.checked,upgrade:null})}/>已达Ⅵ级</label>
    </div>}
  </div>;
}
