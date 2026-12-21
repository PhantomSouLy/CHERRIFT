import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {parse,walk} from "css-tree";
import {expandSmokeCss} from "./helpers/smoke_css.mjs";

test("only unambiguous desktop Home and Gear routes bypass computed styles",()=>{
  const src=readFileSync(new URL("../src/cherrift_app.js",import.meta.url),"utf8");
  const window={CHERRIFT_LAYOUT:{isDesktop:()=>true,isPhone:false}};
  const panel=(id,kind="panel")=>({id,classList:new Set([kind]),style:{}});
  const menu=panel("menu","screen"),gear=panel("gear"),other=panel("settings");
  const body=panel("body","crystal-desktop");
  for(const node of [menu,gear,other,body])node.classList.contains=node.classList.has;
  const app={children:[menu,gear,other]};
  const document={body,getElementById:id=>id==="app"?app:null};
  vm.runInNewContext(src.slice(0,src.indexOf("/* SWIFT_BLOOM_UI_LIFECYCLE_END */")),{window,document});
  const screen=window.CHERRIFT_UI_LIFECYCLE.desktopScreen;
  gear.classList.add("hidden");other.hidden=true;
  assert.equal(screen(),menu);
  gear.classList.delete("hidden");
  assert.equal(screen(),null);
  menu.hidden=true;
  assert.equal(screen(),gear);
  gear.style.display="none";
  assert.equal(screen(),null);
  gear.style.display="";
  window.CHERRIFT_LAYOUT.isPhone=true;
  assert.equal(screen(),null);
  window.CHERRIFT_LAYOUT.isPhone=false;
  body.classList.add("is-playing");
  assert.equal(screen(),null);
});

test("unconfigured Local Preview never polls a missing event endpoint",async()=>{
  const source=readFileSync(new URL("../src/cherrift_event_hub.js",import.meta.url),"utf8");
  let requests=0,timers=0;
  const window={CHERRIFT_PREVIEW:{},CHERRIFT_SUPABASE_CONFIG:{url:""},addEventListener(){}};
  vm.runInNewContext(source,{window,document:{addEventListener(){}},fetch(){requests++;},setTimeout(){timers++;},clearTimeout(){}});
  await window.CHERRIFT_EVENT_HUB.refresh();
  assert.equal(requests,0);
  assert.equal(timers,0);
  assert.equal(window.CHERRIFT_EVENT_HUB.networkStats().requests,0);
});

test("Preview redraws visible Gear once per committed swap and leaves closed Gear alone",async()=>{
  const draws=[];
  let hidden=false,fail=false;
  const panel={classList:{contains:()=>hidden}};
  const window={
    CHERRIFT_PREVIEW:{},dispatchEvent(){},
    UI:{save:{inventory:["a"]},renderGear(){draws.push([...this.save.inventory]);}}
  };
  const source=readFileSync(new URL("../local-preview/preview-auth.js",import.meta.url),"utf8");
  vm.runInNewContext(source,{
    window,structuredClone,console,CustomEvent:class {},localStorage:{setItem(){}},
    document:{getElementById:id=>id==="gear"?panel:null},
    fetch:async(_,options)=>{
      const {operation}=JSON.parse(options.body);
      return {ok:!fail,json:async()=>({ok:!fail,save_data:{inventory:operation==="equip"?[]:["a"]}})};
    }
  });
  const action=window.CHERRIFT_AUTH.gameAction;
  await Promise.all([action("equip"),action("unequip")]);
  fail=true;
  await assert.rejects(action("equip"),/local_action_failed/);
  fail=false;
  hidden=true;
  await action("equip");
  assert.deepEqual(draws,[[],["a"]]);
  assert.deepEqual(window.UI.save.inventory,[]);
});

test("smoke CSS expands nested selectors without dropping declarations",()=>{
  for(const name of ["details","polish"]){
    const source=readFileSync(new URL("../assets/cherrift_desktop_"+name+".css",import.meta.url),"utf8");
    const expanded=expandSmokeCss(source);
    const declarations=css=>{
      const values=[];
      walk(parse(css,{onParseError(error){throw error;}}),{visit:"Declaration",enter(node){values.push(node.property);}});
      return values;
    };
    assert.deepEqual(declarations(expanded),declarations(source));
    assert.ok(!expanded.includes("&"));
  }
});
