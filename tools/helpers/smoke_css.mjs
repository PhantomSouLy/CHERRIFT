import {parse,generate} from "css-tree";

// jsdom 26 uses rrweb-cssom, which rejects native nested style rules.
// Expand them only in the smoke server response. Keep declarations in order,
// including any after a nested rule, and preserve grouping rules and keyframes.
export function expandSmokeCss(source) {
  const tree=parse(source,{onParseError(error){throw error;}});
  function emit(block,parent="") {
    let output="",declarations="";
    function flush(){
      if(declarations)output+=parent+"{"+declarations+"}";
      declarations="";
    }
    for(const node of block.children){
      if(node.type==="Declaration"){
        declarations+=generate(node)+";";
        continue;
      }
      flush();
      if(node.type==="Rule"){
        const scope=parent.includes(",")?`:is(${parent})`:parent;
        const selectors=node.prelude.children.toArray().map(selector=>{
          const text=generate(selector);
          if(!parent)return text;
          return text.includes("&")?text.replaceAll("&",()=>scope):scope+" "+text;
        });
        output+=emit(node.block,selectors.join(","));
      }else if(node.type==="Atrule" && ["media","supports"].includes(node.name)){
        output+="@"+node.name+" "+generate(node.prelude)+"{"+emit(node.block,parent)+"}";
      }else{
        output+=generate(node);
      }
    }
    flush();
    return output;
  }
  return emit(tree);
}
