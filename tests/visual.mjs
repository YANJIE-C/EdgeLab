import {browser} from './browser.mjs'
const {page,snap,close}=await browser()
try{
  await snap('home',1440,900)
  await snap('small',1280,720)
  await page.getByRole('button',{name:'运行测试'}).click()
  await page.waitForSelector('.verdict',{timeout:25000})
  await snap('fail')
  console.log('Screens captured')
}finally{await close()}
