const requestForm=document.querySelector('#request-form'),codeForm=document.querySelector('#code-form'),resetForm=document.querySelector('#reset-form');
const title=document.querySelector('#recovery-title'),description=document.querySelector('#recovery-description'),status=document.querySelector('#recovery-status');
let challenge='',resetToken='';
function stage(form,heading,copy) {
  for(const item of [requestForm,codeForm,resetForm]) item.hidden=item!==form;
  title.textContent=heading;description.textContent=copy;status.textContent='';
  form?.querySelector('input')?.focus();
}
async function submit(form,path,body,success) {
  const buttons=form.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);status.textContent='Please wait…';
  try {
    const response=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    const data=await response.json();
    if(!response.ok) throw new Error(data.error?.message||'Unable to complete your request. Please try again.');
    success(data);
  } catch(error) {status.textContent=error.message;}
  finally {buttons.forEach(b=>b.disabled=false);}
}
requestForm.addEventListener('submit',event=>{
  event.preventDefault();resetToken='';
  submit(requestForm,'/api/auth/recovery/request',Object.fromEntries(new FormData(requestForm)),data=>{
    challenge=data.challenge;codeForm.reset();
    stage(codeForm,'Check your email.','If the email is registered, we sent an eight-digit code. It expires in 10 minutes.');
  });
});
codeForm.addEventListener('submit',event=>{
  event.preventDefault();
  submit(codeForm,'/api/auth/recovery/verify',{challenge,code:new FormData(codeForm).get('code')},data=>{
    resetToken=data.resetToken;codeForm.reset();challenge='';
    stage(resetForm,'Choose your password.','Your email is verified. Choose a unique password with at least 12 characters.');
  });
});
resetForm.addEventListener('submit',event=>{
  event.preventDefault();const values=Object.fromEntries(new FormData(resetForm));
  if(values.password!==values.confirmation){status.textContent='Passwords do not match.';return;}
  submit(resetForm,'/api/auth/recovery/reset',{resetToken,password:values.password},()=>{
    resetToken='';resetForm.reset();
    stage(null,'Password updated.','You can now sign in with your email and new password.');
    const link=document.querySelector('.back-link');link.innerHTML='Sign in to your dashboard <enive-arrow next aria-hidden="true"></enive-arrow>';link.focus();
  });
});
document.querySelector('#restart-recovery').addEventListener('click',()=>{challenge='';resetToken='';stage(requestForm,'Reset your password.','We’ll email you a new one-time code. Requesting one invalidates the previous code.');});
