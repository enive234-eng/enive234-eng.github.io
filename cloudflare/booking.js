const dayInTexas = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"});
export const today = () => dayInTexas.format(new Date());
export const validDay = day => typeof day==="string" && /^\d{4}-\d\d-\d\d$/.test(day) &&
  day>="2020-01-01" && day<=today() && Number.isFinite(Date.parse(day)) &&
  new Date(day).toISOString().slice(0,10)===day;

export async function recordBookingEvent(db,data){
  const {device,channel,event,placement}=data;
  if (!["mobile","desktop"].includes(device) ||
      !["ai","paid","social","email","search","referral","direct","internal"].includes(channel) ||
      !["view","start","repeat"].includes(event) ||
      !(event==="view" ? placement==="none" : ["dock","hero","menu","chat","footer","compare","page"].includes(placement)))
    throw new TypeError("Unknown event");
  const update=db.prepare(`INSERT INTO booking_metrics(day,device,channel,event,placement,total)
    VALUES(?,?,?,?,?,1) ON CONFLICT(day,device,channel,event,placement) DO UPDATE SET total=total+1`)
    .bind(today(),device,channel,event,placement);
  if(event==="view") return update.run();
  // Keep the original counter for the existing dashboard and older clients.
  await db.batch([update,db.prepare("INSERT INTO booking_interest(day,clicks) VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET clicks=clicks+1")]);
}

export async function bookingReport(db){
  const day=today();
  const rows=(await db.prepare(`SELECT device,channel,event,placement,SUM(total) AS total FROM booking_metrics
    WHERE day BETWEEN date(?,'-29 days') AND ? GROUP BY device,channel,event,placement`).bind(day,day).all()).results;
  const confirmed=(await db.prepare("SELECT day,total FROM booking_confirmations WHERE day BETWEEN date(?,'-29 days') AND ? ORDER BY day DESC").bind(day,day).all()).results;
  return {day,rows,confirmed};
}
