// String and array helpers missing in older Android System WebView releases.
if(!String.prototype.replaceAll)Object.defineProperty(String.prototype,'replaceAll',{value:function(s,r){return this.split(s).join(r)}})
if(!Object.fromEntries)Object.fromEntries=items=>{const out=Object.create(null);for(const pair of items)out[pair[0]]=pair[1];return out}
if(!Array.prototype.flatMap)Object.defineProperty(Array.prototype,'flatMap',{value:function(fn){return [].concat(...this.map(fn))}})
if(!Blob.prototype.text)Blob.prototype.text=function(){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsText(this)})}
