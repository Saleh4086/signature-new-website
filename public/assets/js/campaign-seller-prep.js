'use strict';
const plans=[
 ['List without major work','Look at recent sales of homes in comparable condition, not just renovated ones.','Cosmetic upgrades you can’t finish before your target list date. Review what buyers need to know about the home’s condition with your broker.'],
 ['Do a light refresh','Walk through the home as a buyer would. Start with cleaning, lighting, and small visible repairs that fit your schedule.','Replacing kitchens or baths just to match photos of competing homes. Review nearby sales before spending more.'],
 ['Compare a renovation quote','Get a written scope and timeline. Compare the quote and extra carrying costs with sales of updated and unupdated homes.','Signing a contract before you know how the work would affect your listing date and whether the likely price difference makes it worthwhile.']
];const buttons=[...document.querySelectorAll('button[data-plan]')];const fields=['title','first','wait'].map(id=>document.getElementById(id));
for(const button of buttons)button.addEventListener('click',()=>{const i=Number(button.dataset.plan);if(!plans[i]||button.getAttribute('aria-pressed')==='true')return;fields.forEach((n,j)=>n.textContent=plans[i][j]);buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));});
