// A standalone VS Code Live Server preview only serves files.
const staticPreview = typeof location !== "undefined" &&
  ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
  location.port === "5500" && !document.getElementById("enive-server-data");
export const isConfigured = !staticPreview;
const isAdmin = () => location.pathname.startsWith("/admin");
async function api(path, options) {
  try {
  const response = await fetch(path, { credentials: "same-origin", ...options });
  const payload = await response.json().catch(() => ({}));
  return response.ok ? payload : { data: null, error: new Error(payload.error?.message || payload.error || "Request failed") };
  } catch { return {data:null,error:new Error("Connection interrupted. Please try again.")}; }
}
const publicReads = new Map();
class Query {
  constructor(table) { this.table=table; this.spec={action:"select",filters:[],orders:[]}; }
  select(columns="*",options={}){this.spec.columns=columns;this.spec.head=Boolean(options.head);return this;}
  eq(column,value){this.spec.filters.push({column,value,op:"eq"});return this;}
  neq(column,value){this.spec.filters.push({column,value,op:"neq"});return this;}
  order(column,options={}){this.spec.orders.push({column,ascending:options.ascending!==false,referencedTable:options.referencedTable});return this;}
  limit(value){this.spec.limit=value;return this;}
  maybeSingle(){this.spec.maybeSingle=true;return this.run();}
  single(){this.spec.single=true;return this.run();}
  insert(values){this.spec.action="insert";this.spec.values=values;return this;}
  upsert(values){this.spec.action="upsert";this.spec.values=values;return this;}
  update(values){this.spec.action="update";this.spec.values=values;return this;}
  delete(){this.spec.action="delete";return this;}
  run(){const cacheKey=JSON.stringify([this.table,this.spec]);const cached=!isAdmin()&&this.spec.action==="select";if(cached&&publicReads.has(cacheKey))return publicReads.get(cacheKey);const pending=api(`/api/${isAdmin()?"admin":"public"}/data/${this.table}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(this.spec)}).then(result=>{if(result.error)publicReads.delete(cacheKey);return result;});if(cached)publicReads.set(cacheKey,pending);return pending;}
  then(resolve,reject){return this.run().then(resolve,reject);}
}
const storageFrom = bucket => ({
  upload:(path,file)=>api(`/api/admin/storage/${encodeURIComponent(bucket)}/${path.split("/").map(encodeURIComponent).join("/")}`,{method:"PUT",headers:{"content-type":file.type},body:file}),
  remove:async paths=>{for(const path of paths){const result=await api(`/api/admin/storage/${encodeURIComponent(bucket)}/${path.split("/").map(encodeURIComponent).join("/")}`,{method:"DELETE"});if(result.error)return result;}return{error:null};},
  getPublicUrl:path=>({data:{publicUrl:String(path).startsWith("/")?path:`/media/${encodeURIComponent(bucket)}/${String(path).split("/").map(encodeURIComponent).join("/")}`}}),
});
const client={from:table=>new Query(table),storage:{from:storageFrom},functions:{invoke:async(name,{body}={})=>{const r=await api(`/api/${name==="marketing-send"?"admin":"public"}/${name}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body||{})});return r.error?{data:null,error:r.error}:{data:r,error:null};}},auth:{getSession:async()=>{const r=await api("/api/admin/session");return r.error?{data:{session:null},error:r.error}:{data:{session:{user:r.data.user,admin:r.data.admin}},error:null};},signOut:async()=>{const r=await api("/api/auth/logout",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});if(r.error)return r;location.href="/admin/login.html";return{error:null};}}};
export async function getClient(){return client;}
