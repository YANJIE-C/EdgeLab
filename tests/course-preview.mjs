import {browser} from './browser.mjs'
const b=await browser(17495)
try{
  const {page,snap}=b
  await snap('cpp-ref')
  await page.getByRole('button',{name:'原理与边界'}).click()
  await snap('cpp-why',1366,768)
  await page.getByRole('button',{name:'任务与推演'}).click()
  await page.getByRole('button',{name:'下一步',exact:true}).click()
  await snap('cpp-mid',1080,750)
  await snap('cpp-phone',390,840)
  console.log('Captured',b.issues)
}finally{await b.close()}
