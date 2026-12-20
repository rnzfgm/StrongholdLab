import db from "./db.json" with { type: "json" };
import { tiers, fundKeyCard } from "./engine.js";

export function readControls([badge, digit, freeze, refresh]) {
  const free = badge.replace(/\s/g,"").match(/^FREE[X×*]?(\d{1,2})$/i);
  const paid = !/FREE/i.test(badge) && refresh.includes("刷新") && /^[1-9]$/.test(digit);
  return {
    refreshes: free ? Number(free[1]) : paid ? 0 : null,
    refreshPrice: paid ? Number(digit) : null,
    frozen: /解冻|取消冻结/.test(freeze) ? true : freeze === "冻结" ? false : null,
  };
}

// Compare visible, deterministic improvements before spending on unknown rolls.
export function decide(s, result, uncertain=false) {
  const gold = s.gold;
  const plan = result?.plans[0];
  const current = result?.current;
  const roll = s.refreshes > 0 ? 0 : s.refreshes === 0 ? s.refreshPrice : null;
  const upgrade = s.maxLevel ? null : s.upgrade;
  const next = upgrade == null ? null : Math.max(0, upgrade-1);
  const action = (kind,title,reason,balance=gold) => ({kind,title,reason,balance,roll,next});
  if (gold == null) return action("check","核对资金","右下角余额未读清，暂缓买卖和刷新。");
  if (!plan || !current) return action("check","先核对阵容","检查上场人数、待机容量和锁定状态。");

  const baseline = result.withoutBuying || current;
  const promote = plan.promotions?.[0];
  const tier = plan.high.find(k=>!baseline.high.includes(k));
  const active = plan.active.find(k=>!baseline.active.includes(k));
  const buys = plan.buy.length > 0;
  const gain = plan.score - baseline.score;
  const purchase = () => {
    const reason = promote ? "凑齐三名，晋升后可免费三选一。"
      : tier ? tier+"升到 "+tiers[tier].high+" 人档。"
      : active ? "上场后可激活"+active+"。"
      : "按当前偏好，换人后阵容评分更高。";
    const sell = plan.sell.length ? "先卖 "+plan.sell.join("、")+"，再买 " : "买 ";
    const source = plan.sell.length ? plan.sell.map((n,i)=>plan.saleZones[i]+n).join("、")+"合计回收 "+plan.revenue+" 金。":"";
    return action("buy",sell+plan.buy.join("、"),source+reason+"花 "+plan.cost+" 金。",plan.balance);
  };
  if (buys && (promote || tier || active || gain>=6)) return purchase();

  const hold = s.shop.filter(p => db.o[p.name] && p.cost!=null && p.cost>gold)
    .map(p=>{
      const tags=db.o[p.name][1];
      const owned=s.field.concat(s.bench).filter(n=>n===p.name).length;
      const pair=owned===2 && s.field.includes(p.name) && !s.elite.includes(p.name)
        && tags.some(k=>current.active.includes(k));
      const key=tags.find(k=>!owned && tiers[k]?.high && current.progress[k]?.effective===tiers[k].high-1);
      const target=tags.find(k=>s.targets.includes(k) && current.active.includes(k));
      return {...p, priority:pair?3:key?2:target&&!owned?1:0,
        why:pair?"可三合一":key?key+"差一人升档":"契合目标盟约"+target};
    }).filter(p=>p.priority).sort((a,b)=>b.priority-a.priority||a.cost-b.cost)[0];
  if (hold && !uncertain) {
    const funding = fundKeyCard(s,hold,current);
    if (funding) {
      const sale = funding.sold.map(x=>x.zone+"的"+x.name+" +"+x.value).join("、");
      const after = hold.priority===3 ? "合成精锐" : funding.onField ? "上场" : "先放待机区";
      return {...action("buy","卖人补钱 · 买 "+hold.name,
        "先卖"+sale+"，花 "+hold.cost+" 金买入"+after+"。保留当前盟约和人数档。请核对售价。",funding.balance),reserveBuy:true,sold:funding.sold.map(x=>x.name)};
    }
    const title = s.frozen ? "保持冻结" : s.frozen===false ? "冻结商店" : "确认商店已冻结";
    return action("freeze",title+" · 留 "+hold.name,hold.why+"，还差 "+(hold.cost-gold)+" 金。冻结会保留整店。");
  }
  const gear = result.gear?.find(g=>!g.held && g.affordable && g.target && g.score>=8);
  if (gear && !uncertain && upgrade!==0 && (s.gear?.length<5 || gear.merge || gear.combo) &&
      (gear.combo || gear.merge || gear.score>=11 || (!buys && gold-gear.cost>=2))) {
    return action("equip","买 "+gear.name+" → "+gear.target,
      (gear.combo?"组合为"+gear.combo+"。":gear.merge?"同名装备可进阶。":"")+gear.why+"，花 "+gear.cost+" 金。",gold-gear.cost);
  }
  if (upgrade===0 || (upgrade!=null && gold>=upgrade &&
      (upgrade<=2 || s.mode==="成长" || gold-upgrade>=3))) {
    return action("upgrade","升本", "花 "+upgrade+" 金，提高后续招募上限。"+(s.refreshes>0 && s.frozen===false && !uncertain?"可先升本再用免费刷新。":""),gold-upgrade);
  }
  if (buys && !plan.sell.length) return purchase();
  if (s.shop.length && !s.shop.some(p=>db.o[p.name])) return action("check","先核对装备","当前没有可评估的干员，确认装备需求后再刷新。");
  if (uncertain || !s.shop.length || s.shop.some(p=>!p.name || p.cost==null))
    return action("check","先核对再刷新","阵容或商品信息不全，避免刷掉需要的牌。");
  if (s.frozen) return action("hold","暂时保留冻结","商店已冻结，确认不再需要留牌后再刷新。");
  if (s.frozen==null || roll==null)
    return action("check","核对刷新按钮","确认冻结状态、免费次数和刷新费用后再决定。");
  const miracle = current.active.includes("奇迹") && s.layers.奇迹>=100;
  const reserve = (upgrade!=null && gold>=next && gold-roll<next);
  if (roll===0 || (gold-roll>=2 && !reserve && (miracle || gold-roll>=3))) {
    return action("roll",roll===0?"免费刷新一次":"刷新一次",
      (roll===0?"剩 "+s.refreshes+" 次免费刷新。":"花 "+roll+" 金。")+
      (miracle?"奇迹已达 100 层，至少出现一名当前本级干员。":"刷新后再截图比较新商品。"),gold-roll);
  }
  return action("hold","留钱",reserve?"付费刷新会影响下回合升本。":"保留购买资金，等下一轮商店。");
}
