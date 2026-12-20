(function(){
 'use strict';
 // Navigation and copied URLs are prefill only. Set a short-lived marker
 // only for the customer's actual submit on the two opt-in service forms.
 for(const marker of document.querySelectorAll('form[action="/fare/"] input[data-explicit-quote][name="auto"][value="1"]')){
  const form=marker.form;
  if(!form||!form.elements.namedItem('from')||!form.elements.namedItem('to')||!form.elements.namedItem('service'))continue;
  form.addEventListener('submit',event=>{
   if(!event.isTrusted||!form.checkValidity())return;
   try{sessionStorage.setItem('smart24_explicit_quote_submit',String(Date.now()));}catch(_){/* manual quote remains available */}
  });
 }
})();
