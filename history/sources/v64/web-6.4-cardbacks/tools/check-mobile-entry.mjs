import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
await page.goto('http://127.0.0.1:8070/web-6.4-cardbacks/',{waitUntil:'networkidle'});await page.locator('#cardBackOpen').click();await page.locator('#cb-large').evaluate(i=>i.decode());
await page.screenshot({path:path.join(root,'verification','cardback-picker-mobile.png')});
const checks=await page.evaluate(()=>({entryWorks:document.getElementById('cardBackDialog').open,noDialogOverflow:document.getElementById('cardBackDialog').scrollWidth<=document.getElementById('cardBackDialog').clientWidth,poetRows:[...document.querySelectorAll('[data-cb-poet]')].map(e=>({poet:e.textContent,y:e.getBoundingClientRect().y,width:e.getBoundingClientRect().width}))}));
fs.writeFileSync(path.join(root,'verification','mobile-entry.json'),JSON.stringify(checks,null,2));console.log(JSON.stringify(checks));await browser.close();
