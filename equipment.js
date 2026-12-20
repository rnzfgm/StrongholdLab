import db from "./db.json" with {type:"json"};
import roles from "./roles.json" with {type:"json"};

function suitability(item,n,s,active) {
  const [job,position,tags]=roles[n];
  const [tier,links]=db.o[n];
  const lit=links.filter(k=>active.includes(k));
  const front=position==="MELEE", tank=job==="TANK", medic=job==="MEDIC";
  const attack=job==="SNIPER" || job==="CASTER" || tags.includes("输出");
  const pair=s.field.concat(s.bench).filter(x=>x===n).length===2;
  const elite=s.elite.includes(n);
  const focus=lit.some(k=>s.targets.includes(k));
  const fit=(value,why)=>({n,why,score:value+tier*.2+Number(elite)*.5+Number(focus)*.6});
  switch(item){
    case "拟态物质": return pair&&!elite?fit(12,"复制第三名初始干员，可触发精锐化"):null;
    case "博士投影": return !elite&&!pair?fit(tier+3,"优先让高阶主力晋升，基础版下回合生效"):null;
    case "随身身份牌": case "卫戍推荐信": {
      const relevant=item==="随身身份牌"?links:lit;
      return relevant.length?fit(3+2*relevant.length,"可叠加"+relevant.join("、")+"层数"):null;
    }
    case "人事部记录": case "寻呼模块": case "简易通讯机":
      return fit((s.targets.includes(links[0])?7:3)+Number(lit.includes(links[0])),
        "第一盟约为"+links[0]+"，用于找同盟约干员"+(item==="人事部记录"?"，先买好当前商店的牌":""));
    case "精准狙击镜": return job==="SNIPER"?fit(8,"优先远程输出，需确认能打到超过 3 格的目标"):null;
    case "护盾无人机": return medic||tags.includes("治疗")?fit(9,"治疗时可为友军提供护盾"):null;
    case "灼燃维式重锤":return job==="CASTER"?fit(9,"术师的法术伤害可触发附加效果"):null;
    case "战栗维式重锤":return front?fit(7,"地面干员攻击可触发战栗"):null;
    case "蜂鸣器": case "坚守盾牌": case "歌利亚头盔": case "不退者力场":
    case "不退者之盾": case "不退者卫护系统": case "天马之盔": case "乌萨斯呼吸器":
      return front?fit(tank?9:6,"优先给承担阻挡的前排，提高生存能力"):null;
    case "灵巧涡轮手套": case "雪祀之衣": case "伪装服":
      return !front?fit(attack?8:6,"优先后排，减少被攻击的风险"):null;
    case "叙拉古正装":return fit(attack?8:6,"自身提速，部署方向左右两侧尽量放输出干员");
    case "多功能补剂":return lit.length&&!medic?fit(4+lit.length,"攻击叠加"+lit.join("、")+"临时层数"):null;
    case "谢拉格不融冰": case "伊比利亚骨刺刀": case "电流维式重锤":
      return !medic&&attack?fit(job==="SNIPER"?8:7,"多次造成伤害可反复触发，优先高频输出"):null;
    case "瓶装烈性反应": return active.includes("炎")&&attack?fit(8,"配合炎的元素损伤，优先给主力输出"):null;
    case "不屈弹射器": case "突袭手雷": case "卡西米尔竞技旗":
      return front?fit(links.includes("突袭")?8:5,"优先给频繁再部署的前排"):null;
    case "聚合急救箱":case "莱塔尼亚小鼓":case "可靠怀表":case "萨尔贡浓茶":
    case "迅捷作战粮":case "炎国短刀":
      return fit(medic||attack?6:4,"优先覆盖主力，结合技能和攻击范围确认");
    case "源石溶剂":case "虹彩活血饮料":case "汲取者之心":case "汲取者之镰":
      return tags.includes("生存")?fit(5,"有生存标签，仍需核对掉血或治疗限制"):null;
    case "变形同构体":case "信标":return null;
    default:
      return !medic?fit(attack?7:4,"优先主力输出，兼顾等阶和已激活盟约"):null;
  }
}

export function equipment(s,active) {
  const held=s.gear||[];
  const owned=[...new Set(s.field.concat(s.bench))];
  const cards=held.map(name=>({name,held:true,cost:0})).concat(s.shop.filter(p=>db.e[p.name]));
  const used=new Map(), combined=new Set();
  return cards.filter(p=>db.e[p.name]).flatMap(p=>{
    const text=db.e[p.name][1];
    const recipe=text.match(/若与“(.+?)”同时持有则组合为“(.+?)”/);
    const combo=recipe&&held.includes(recipe[1])?recipe[2]:null;
    if(combo && p.held){
      if(combined.has(combo))return [];
      combined.add(combo);
    }
    const item=combo||p.name;
    const effect=db.e[item][1];
    const consumable=effect.includes("装备时销毁") && item!=="博士投影";
    const generic=consumable&&!/携带者|该干员|该初始干员/.test(effect);
    const options=owned.flatMap(n=>{
      if(generic||(!consumable&&(used.get(n)||0)>=2))return [];
      const fit=suitability(item,n,s,active);
      if(!fit)return [];
      const bench=!s.field.includes(n);
      return [{...fit,bench,score:fit.score-(bench&&!consumable?3:0)}];
    }).sort((a,b)=>b.score-a.score);
    const best=options[0];
    if(best&&p.held&&!consumable)used.set(best.n,(used.get(best.n)||0)+1);
    const merge=!p.held&&held.includes(item)&&text.includes("【进阶】");
    const why=best?.why || (item==="信标"?"会销毁目标干员，不自动指定人选":
      item==="变形同构体"?"需核对另一件装备的盟约效果":
      generic?"消耗品，按效果使用":"暂留，未找到明确适配的干员");
    const affordable=p.held || (p.cost!=null && s.gold!=null && p.cost<=s.gold);
    const score=best?.score??0;
    return {name:p.name,partner:combo?recipe[1]:null,cost:p.cost,held:!!p.held,combo,merge,why,affordable,
      target:best?.n,bench:best?.bench,alternate:options[1]?.n,
      score:score+(combo?4:merge?2:0),effect:effect.split("【进阶】")[merge?1:0].replace(/^【[^】]+】/,"")};
  }).sort((a,b)=>Number(b.held)-Number(a.held)||b.score-a.score);
}
