'use strict';
// Synthetic records only; all requests are intercepted before leaving the browser.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const serve = route => {
    const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
    return route.fulfill({ status: 404, body: 'offline synthetic fixture' });
  };
  await page.route('**/*', serve);
  const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
  await page.addInitScript(() => {
    const t = value => Date.parse('2026-11-26T' + value + '+01:00');
    const activity = (id, hour, extra = {}) => ({ id, name: id, status: 'finished', startAt: t(hour + ':00:00'), endAt: t(hour + ':30:00'), createdAt: t(hour + ':00:00'), segments: [{ start: t(hour + ':00:00'), end: t(hour + ':30:00') }], ...extra });
    const plan = (id, sessionId, start, end) => ({ id, sessionId, name: id, startAt: t(start), endAt: t(end), status: 'planned', reminder: false });
    const sessions = [
      activity('linked', '08', { name: 'University lecture', plannedId: 'linked-plan', activityDetails: { focusLevel: 'High' } }),
      activity('plan-only', '09', { plannedId: 'plan-only-id', activityDetails: { focusLevel: 'Not specified' } }),
      activity('ambiguous-link', '10', { plannedId: 'first-plan' }),
      activity('duplicate-plan', '11', { plannedId: 'duplicate-plan-id' }),
      activity('conflicting-focus', '12', { activityDetails: { focusLevel: 'High' }, activityDetailsV252: { studyFocus: 'Low' } }),
      activity('short', '04', { startAt: t('04:00:10'), endAt: t('04:00:40'), createdAt: t('04:00:10'), segments: [{ start: t('04:00:10'), end: t('04:00:40') }] }),
      activity('unlinked', '13'), activity('focus-withheld', '06', { activityDetails: { focusLevel: 'High' }, activityDetailsV252: { studyFocus: 'Not specified' } }), activity('invalid-plan', '07', { plannedId: 'invalid-plan-id' }), activity('escaped-focus', '05', { activityDetailsV252: { studyFocus: '<script>unsafe()</script>' } }),
      { id: 'running-linked', name: 'Ongoing study', status: 'running', startAt: t('14:00:00'), endAt: null, createdAt: t('14:00:00'), segments: [{ start: t('14:00:00'), end: null }], plannedId: 'running-plan', activityDetailsV252: { studyFocus: 'medium' } },
      { id: 'paused', name: 'Paused reading', status: 'paused', startAt: t('15:00:00'), endAt: null, createdAt: t('15:00:00'), segments: [{ start: t('15:00:00'), end: t('15:15:00') }] }
    ];
    const schedule = [plan('linked-plan', 'linked', '08:00:00', '09:30:00'), plan('plan-only-id', null, '09:00:00', '10:15:00'),
      plan('first-plan', 'other-session', '10:00:00', '11:00:00'), plan('second-plan', 'ambiguous-link', '10:00:00', '10:45:00'),
      plan('duplicate-plan-id', 'duplicate-plan', '11:00:00', '12:00:00'), plan('duplicate-plan-id', null, '11:00:00', '11:30:00'),
      plan('running-plan', 'running-linked', '14:00:00', '17:00:00'), { ...plan('invalid-plan-id', 'invalid-plan', '07:00:00', '08:00:00'), startAt: false }];
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule, todos: [] }));
  });
  try {
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTrackOpenTodayItem);
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
    const read = async (id, hour) => {
      assert(await page.evaluate(([key, value]) => window.lifeosTrackOpenTodayItem('record', key, Date.parse('2026-11-26T' + value + ':00:00+01:00')), [id, hour]));
      return page.locator('#caDialogBody .ca-record-detail').evaluateAll(rows => Object.fromEntries(rows.map(row => [row.querySelector('span')?.textContent, row.querySelector('select')?.value ?? row.querySelector('strong')?.textContent])));
    };
    const close = () => page.locator('#loCADialog [data-ca-close]').last().click();
    const checkStatus = async (label, kind) => {
      const status = page.locator('#caDialogBody .ca-today-facts .ca-record-detail').filter({has:page.locator('span',{hasText:'Status'})}).locator('strong');
      assert.equal(await status.innerText(), label);
      assert(await status.evaluate((node,expected)=>node.classList.contains('ca-today-status-'+expected),kind));
      for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){
        await page.setViewportSize(size);
        const state=await status.evaluate(node=>{const s=getComputedStyle(node),l=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05),fg=l(s.color),bg=l(s.backgroundColor),card=l(getComputedStyle(node.closest('.ca-today-facts')).backgroundColor),r=node.getBoundingClientRect(),row=node.closest('.ca-record-detail').getBoundingClientRect();return {contrast:ratio(fg,bg),cardContrast:ratio(fg,card),clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1,outside:r.left<row.left-1||r.right>row.right+1}});
        assert(state.contrast>=4.5&&state.cardContrast>=4.5&&!state.clipped&&!state.outside,'Status is readable in the activity facts: '+JSON.stringify({label,size,state}));
      }
      await page.setViewportSize({width:393,height:780});
    };
    const narrowEvidence = async theme => {
      await page.setViewportSize({ width: 320, height: 600 });
      const facts = await page.locator('#caDialogBody .ca-today-facts .ca-record-detail').evaluateAll(items => items.map(row => { const label = row.querySelector('span'), value = row.querySelector('strong, select'), a = label.getBoundingClientRect(), b = value.getBoundingClientRect(); return { label: label.textContent, overlap: a.left < b.right-1 && a.right > b.left+1 && a.top < b.bottom-1 && a.bottom > b.top+1, clipped: label.scrollWidth > label.clientWidth + 1 || value.scrollWidth > value.clientWidth + 1 }; }));
      assert(facts.length >= 7 && facts.every(row => !row.overlap && !row.clipped), 'Saved evidence remains readable at a narrow width: ' + JSON.stringify(facts));
      const category = page.getByRole('combobox', {name:'Review category'});assert(await page.locator('[data-ca-category-save]').isHidden(),'The unchanged category does not show a redundant save action');const contrast = await category.evaluate(node => {const s=getComputedStyle(node),luminance=value=>{const rgb=value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722},a=luminance(s.color),background=s.backgroundColor==='rgba(0, 0, 0, 0)'?getComputedStyle(node.closest('.ca-today-facts')).backgroundColor:s.backgroundColor,b=luminance(background),r=node.getBoundingClientRect();return {ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),width:r.width,height:r.height}});assert(contrast.ratio>=4.5&&contrast.width>=120&&contrast.height>=44,'The inline category stays readable and touch accessible: '+JSON.stringify(contrast));const beforeFocus=await category.boundingBox();await category.evaluate(node=>node.focus({preventScroll:true}));const afterFocus=await category.boundingBox();assert(beforeFocus&&afterFocus&&['x','y','width','height'].every(k=>Math.abs(beforeFocus[k]-afterFocus[k])<=1),'Revealing Save must not move the selector under a touch: '+JSON.stringify({beforeFocus,afterFocus}));assert(await page.locator('[data-ca-category-save]').isVisible(),'Focusing the category reveals the explicit save action even without changing its value');await page.keyboard.press('Tab');assert(await page.locator('[data-ca-category-save]').evaluate(node=>document.activeElement===node),'Keyboard users can reach the revealed save action');
      await category.evaluate(node=>{node.style.fontFamily='monospace';node.style.fontSize='32px';window.dispatchEvent(new Event('resize'))});assert(await page.locator('.ca-today-category-row').evaluate(node=>node.classList.contains('ca-today-category-wrap')),'The category stacks when a larger font needs room');const stacked=await category.evaluate(node=>{const a=node.parentElement.querySelector('span').getBoundingClientRect(),b=node.getBoundingClientRect();return {overlap:a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1}});assert(!stacked.overlap,'A stacked label and select must not overlap');await category.evaluate(node=>{node.style.removeProperty('font-family');node.style.removeProperty('font-size');window.dispatchEvent(new Event('resize'))});
      const categorySave=page.getByRole('button',{name:'Save category'});const saveLayout=await categorySave.evaluate(node=>{const s=getComputedStyle(node),r=node.getBoundingClientRect(),select=node.parentElement.querySelector('select').getBoundingClientRect(),l=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=l(s.color),b=l(s.backgroundColor);return {width:r.width,height:r.height,overlap:select.left<r.right-1&&select.right>r.left+1&&select.top<r.bottom-1&&select.bottom>r.top+1,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});assert(saveLayout.width>=44&&saveLayout.height>=44&&!saveLayout.overlap&&saveLayout.contrast>=4.5,'The category save remains distinct, readable and touch accessible: '+JSON.stringify(saveLayout));
      await category.selectOption({label:'Friends and social'});const longLayout=await category.evaluate(node=>{const style=getComputedStyle(node),context=document.createElement('canvas').getContext('2d');context.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');return {needed:context.measureText(node.selectedOptions[0].textContent).width+(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0)+24,width:node.clientWidth,wrapped:node.parentElement.classList.contains('ca-today-category-wrap'),fullVisible:!document.getElementById('caTodayCategoryFull').hidden}});assert(longLayout.needed<=longLayout.width+1||longLayout.wrapped&&longLayout.fullVisible,'A longer category must fit or expose its full label: '+JSON.stringify(longLayout));const longSize=await category.boundingBox();assert(longSize.width>=120&&longSize.height>=44,'A longer category retains a usable touch target: '+JSON.stringify(longSize));
      await page.setViewportSize({width:393,height:600});await page.waitForFunction(()=>innerWidth===393);const wide=await category.evaluate(node=>{const style=getComputedStyle(node),context=document.createElement('canvas').getContext('2d');context.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');const needed=context.measureText(node.selectedOptions[0].textContent).width+(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0)+24;return {needed,width:node.clientWidth,fullVisible:!document.getElementById('caTodayCategoryFull').hidden}});assert(wide.needed<=wide.width+1||wide.fullVisible,'The selected category stays readable after resizing: '+JSON.stringify(wide));await page.setViewportSize({width:320,height:600});await page.waitForFunction(()=>innerWidth===320);assert.equal(await category.inputValue(),'Friends and social','Resizing retains the selected category');const narrowed=await category.evaluate(node=>{const style=getComputedStyle(node),context=document.createElement('canvas').getContext('2d');context.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');return {needed:context.measureText(node.selectedOptions[0].textContent).width+(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0)+24,width:node.clientWidth,fullVisible:!document.getElementById('caTodayCategoryFull').hidden}});assert(narrowed.needed<=narrowed.width+1||narrowed.fullVisible,'The selected category remains readable when narrowed: '+JSON.stringify(narrowed));
      if(process.env.TODAY_DETAIL_COMPACT_CATEGORY_CAPTURE){await category.scrollIntoViewIfNeeded();await page.screenshot({path:'docs/design/today/current/v1-detail-long-category-'+theme+'.png'})}
      const longText='A very long synthetic category name that must remain completely readable without truncation';await category.evaluate((node,text)=>{const option=new Option(text,text);node.add(option);node.value=text;node.dispatchEvent(new Event('change',{bubbles:true}))},longText);const full=page.locator('#caTodayCategoryFull');assert(await full.isVisible());assert.equal(await full.innerText(),longText,'A very long selection remains visible in full');const fullLayout=await full.evaluate(node=>{const r=node.getBoundingClientRect(),container=node.closest('.ca-today-facts').getBoundingClientRect(),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(getComputedStyle(node).color),b=lum(getComputedStyle(node.closest('.ca-today-facts')).backgroundColor);return {font:parseFloat(getComputedStyle(node).fontSize),clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1,outside:r.left<container.left||r.right>container.right+1,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});assert(fullLayout.font>=12&&!fullLayout.clipped&&!fullLayout.outside&&fullLayout.contrast>=4.5,'The full label must remain readable: '+JSON.stringify(fullLayout));
      await category.selectOption({label:'University'});await category.evaluate((node,text)=>{const option=[...node.options].find(item=>item.value===text);if(option)option.remove()},longText);assert(await page.locator('#caTodayCategoryFull').isHidden());
      for (const selector of ['[data-ca-category-save]','[data-ca-today-edit-footer="linked"]','[data-ca-today-record="linked"]','[data-ca-today-move]','#loCADialog .ca-x']) {
        const control=page.locator(selector);await control.scrollIntoViewIfNeeded();
        const box=await control.evaluate(node=>{const r=node.getBoundingClientRect(),sheet=node.closest('.ca-sheet').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,sheetTop:sheet.top,sheetBottom:sheet.bottom,hit:hit===node||node.contains(hit)}});
        assert(box.width>=44&&box.height>=44&&box.top>=box.sheetTop-1&&box.bottom<=box.sheetBottom+1&&box.hit,'Narrow activity action is reachable: '+JSON.stringify({selector,box}));
      }
      await page.setViewportSize({ width: 393, height: 780 });
      await page.waitForFunction(() => {const n=document.querySelector('#loCADialog #lifeosNavigation'),v=window.visualViewport;if(!n||!v||v.height!==780)return false;return Math.abs(n.getBoundingClientRect().bottom-(v.offsetTop+v.height))<2});
      await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});const initial=await page.evaluate(()=>{const nav=document.querySelector('#loCADialog #lifeosNavigation').getBoundingClientRect();return [...document.querySelectorAll('#loCADialog .ca-x, #caDialogBody [data-ca-category-save], #caDialogBody [data-ca-today-edit-footer="linked"], #caDialogBody [data-ca-today-move="linked"], #loCADialog [data-ca-today-record="linked"]')].map(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {name:node.textContent.trim(),bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit)}})});assert(initial.length===5&&initial.every(item=>item.bottom<=item.navTop+1&&item.hit),'The main actions fit above browser navigation: '+JSON.stringify(initial));
    };
    const compactActions = async () => {
      for(const size of [{width:320,height:600},{width:340,height:600},{width:360,height:650},{width:375,height:650},{width:393,height:780},{width:412,height:780}]){
        await page.setViewportSize(size);await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});
        for(const font of ['', 'Arial, sans-serif', 'monospace', 'DejaVu Sans, sans-serif', 'Liberation Sans, sans-serif', 'serif']){
        await page.locator('#caDialogTitle, #loCADialog .ca-today-header-history').evaluateAll((nodes,value)=>nodes.forEach(node=>node.style.fontFamily=value),font);
        const layout=await page.evaluate(()=>{const head=document.querySelector('#loCADialog .ca-sheet-head').getBoundingClientRect(),titleNode=document.getElementById('caDialogTitle'),title=titleNode.getBoundingClientRect(),titleStyle=getComputedStyle(titleNode),back=document.querySelector('#loCADialog .ca-x').getBoundingClientRect(),node=document.querySelector('#loCADialog [data-ca-today-record]'),history=node.getBoundingClientRect(),hit=document.elementFromPoint((history.left+history.right)/2,(history.top+history.bottom)/2),style=getComputedStyle(node),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(style.color),b=lum(style.backgroundColor);return {head:{top:head.top,bottom:head.bottom},title:{left:title.left,right:title.right,height:title.height,font:parseFloat(titleStyle.fontSize),lineHeight:parseFloat(titleStyle.lineHeight),clipped:titleNode.scrollWidth>titleNode.clientWidth+1},back:{left:back.left,right:back.right},history:{left:history.left,right:history.right,top:history.top,bottom:history.bottom,width:history.width,height:history.height,clipped:node.scrollWidth>node.clientWidth+1,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)},hit:hit===node||node.contains(hit)}});
        assert(layout.history.width>=44&&layout.history.height>=44&&layout.history.top>=layout.head.top-1&&layout.history.bottom<=layout.head.bottom+1&&layout.history.left>=layout.title.right-1&&layout.back.right<=layout.title.left+1&&layout.hit&&!layout.title.clipped&&!layout.history.clipped&&layout.history.contrast>=4.5&&layout.title.font>=20&&layout.title.height<=layout.title.lineHeight+1,'The full title, History and Back remain clear, readable and reachable in the compact header: '+JSON.stringify({size,font,layout}));
        const representation=await page.locator('#loCADialog .ca-today-header-history').evaluate(node=>({name:node.getAttribute('aria-label'),title:node.getAttribute('title'),icon:getComputedStyle(node.querySelector('.ca-history-icon')).display,label:getComputedStyle(node.querySelector('.ca-history-label')).display}));assert(representation.name==='Open in History / edit'&&representation.title==='Open in History'&&(size.width<=375?representation.icon!=='none'&&representation.label==='none':representation.icon==='none'&&representation.label!=='none'),'History remains named with an appropriate compact or full label: '+JSON.stringify({size,font,representation}));
        }
      }
      await page.locator('#caDialogTitle, #loCADialog .ca-today-header-history').evaluateAll(nodes=>nodes.forEach(node=>node.style.removeProperty('font-family')));
      await page.setViewportSize({width:393,height:780});await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});
      await page.locator('#loCADialog .ca-x').focus();await page.keyboard.press('Tab');assert(await page.locator('[data-ca-today-record="linked"]').evaluate(node=>document.activeElement===node),'Keyboard focus follows the visible header order from Back to History');await page.keyboard.press('Tab');assert(await page.locator('[data-ca-today-date="2026-11-25"]').evaluate(node=>document.activeElement===node),'Keyboard focus continues from History to the Timeline date');
      const rows=await page.evaluate(()=>{const edit=document.querySelector('[data-ca-today-edit-footer="linked"]').getBoundingClientRect(),move=document.querySelector('[data-ca-today-move="linked"]').getBoundingClientRect();return {edit:{top:edit.top,bottom:edit.bottom},move:{top:move.top,bottom:move.bottom}}});assert(Math.abs(rows.edit.top-rows.move.top)<1&&Math.abs(rows.edit.bottom-rows.move.bottom)<1,'Edit and Move share the reference action row');
    };
    const captureVisual = async theme => {
      if(!process.env.TODAY_DETAIL_VISUAL_AUDIT_CAPTURE)return;
      fs.mkdirSync('docs/design/today/current',{recursive:true});
      for(const size of [{width:393,height:780},{width:320,height:600},{width:393,height:460}]){
        await page.setViewportSize(size);await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.evaluate(()=>document.activeElement?.blur());
        await page.waitForFunction(({width,height})=>{const history=document.querySelector('#loCADialog .ca-today-header-history'),nav=document.querySelector('#loCADialog #lifeosNavigation'),sheet=document.querySelector('#loCADialog .ca-sheet');return innerWidth===width&&visualViewport?.height===height&&history&&getComputedStyle(history).visibility==='visible'&&nav&&sheet&&Math.abs(nav.getBoundingClientRect().bottom-height)<2&&sheet.scrollTop===0},size);
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        await page.screenshot({path:`docs/design/today/current/v1-detail-audit-${theme}-${size.width}x${size.height}.png`});
      }
      await page.setViewportSize({width:393,height:780});await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});
    };
    await page.locator('#apTab1').click();let rows = await read('linked', '08');
    for(const [selector,min] of [['#caDialogBody .ca-record-detail',15],['#caDialogBody .ca-today-identity strong',16],['#caDialogBody .ca-today-identity small',13],['#caTodayCategory',15],['#caDialogBody .ca-today-actions button',14]])assert(parseFloat(await page.locator(selector).first().evaluate(node=>getComputedStyle(node).fontSize))>=min,'Activity details text stays readable: '+selector);
    assert.equal(await page.locator('#caDialogTitle').innerText(),'Timeline – Details','The Timeline uses the reference heading for a recorded activity');
    assert(!(await page.locator('[data-ca-today-date-current]').innerText()).includes('Timeline'),'The Timeline heading supplies context without repeating it in the date');assert((await page.locator('[data-ca-today-date-current]').getAttribute('aria-label')).includes('Open this day in Timeline'));
    assert.equal(rows['Current planned time'], '1h 30m', 'Show the exact duration of an explicitly linked, unique plan');
    assert.equal(rows['Focus level'], 'High', 'Show a focus level that the user actually saved');
    assert.equal(rows.Category, 'University', 'The category is visible as an editable fact');
    assert.equal(rows['Start time'], '08:00', 'A full same-day activity uses the date already shown above');
    assert((await page.locator('#caDialogBody .ca-record-detail').filter({hasText:'Start time'}).locator('strong').getAttribute('title')).includes('2026'), 'The full date and time remain available');
    await checkStatus('Finished','positive');
    await compactActions();
    await captureVisual('dark');
    if(process.env.TODAY_DETAIL_HEADER_ACTIONS_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-detail-header-actions-dark.png'});
    if(process.env.TODAY_DETAIL_LEGIBILITY_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-detail-legibility-dark.png'});
    if(process.env.TODAY_DETAIL_REFERENCE_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-detail-reference-dark.png'});
    if(process.env.TODAY_DETAIL_TITLE_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-title-dark.png'})}
    if(process.env.TODAY_DETAIL_IDLE_CATEGORY_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-idle-category-dark.png'})}
    if(process.env.TODAY_DETAIL_DATE_LABEL_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-date-label-dark.png'})}
    await narrowEvidence('dark');
    if(process.env.TODAY_DETAIL_MOVE_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-move-dark.png'})}
    if(process.env.TODAY_DETAIL_ACTIONS_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-actions-dark.png'})}
    if(process.env.TODAY_DETAIL_COMPACT_CATEGORY_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-compact-category-dark.png'})}
    if(process.env.TODAY_DETAIL_STATUS_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-status-dark.png'})}
    if (process.env.TODAY_LINKED_DETAIL_CAPTURE || process.env.TODAY_DETAIL_CATEGORY_CAPTURE) { await page.locator('#loCADialog .ca-sheet').evaluate(node => { node.scrollTop = 0; }); await page.screenshot({ path: 'docs/design/today/current/' + (process.env.TODAY_DETAIL_CATEGORY_CAPTURE ? 'v1-detail-category-inline-dark.png' : 'v1-detail-linked-dark.png') }); }
    for (const selector of ['[data-ca-today-edit]', '#caTodayCategory', '[data-ca-category-save]', '[data-ca-today-record="linked"]', '[data-ca-today-move]']) {
      const control = page.locator(selector); await control.scrollIntoViewIfNeeded();
      assert(await control.evaluate(node => { const r = node.getBoundingClientRect(), sheet = node.closest('.ca-sheet').getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height >= 44 && r.top >= sheet.top - 1 && r.bottom <= sheet.bottom + 1 && (hit === node || node.contains(hit)); }), selector + ' remains reachable with saved evidence');
    }
    await close(); assert(await page.evaluate(() => window.lifeosTrackOpenTodayItem('record', 'short', Date.parse('2026-11-26T04:00:10+01:00'))));const shortFacts=await page.locator('#caDialogBody .ca-record-detail').evaluateAll(items=>Object.fromEntries(items.map(row=>[row.querySelector('span')?.textContent,row.querySelector('strong')?.textContent])));assert.equal(shortFacts['Start time'],'04:00:10');assert.equal(shortFacts['End time'],'04:00:40');assert((await page.locator('#caDialogBody .ca-today-identity small').innerText()).includes('04:00:10–04:00:40'),'Short intervals show useful seconds');await close(); rows = await read('plan-only', '09'); assert.equal(rows['Current planned time'], '1h 15m'); assert.equal(rows['Focus level'], undefined); await close();
    for (const [id, hour] of [['ambiguous-link', '10'], ['duplicate-plan', '11'], ['unlinked', '13'], ['invalid-plan', '07']]) { rows = await read(id, hour); assert.equal(rows['Current planned time'], undefined, id + ' must not acquire guessed plan evidence'); await close(); }
    rows = await read('conflicting-focus', '12'); assert.equal(rows['Focus level'], undefined, 'Conflicting saved focus entries are not guessed'); await close();
    rows = await read('focus-withheld', '06'); assert.equal(rows['Focus level'], undefined, 'An explicit unspecified value is not overridden by a conflicting older value'); await close();
    rows = await read('escaped-focus', '05'); assert.equal(rows['Focus level'], '<script>unsafe()</script>'); assert.equal(await page.locator('#caDialogBody script').count(), 0, 'Saved focus text is never treated as markup'); await close();
    assert(await page.evaluate(() => window.lifeosTrackOpenTodayItem('active', 'running-linked', 0)));
    rows = await page.locator('#caDialogBody .ca-record-detail').evaluateAll(items => Object.fromEntries(items.map(row => [row.querySelector('span')?.textContent, row.querySelector('strong')?.textContent])));
    assert.equal(rows['Current planned time'], '3h'); assert.equal(rows['Focus level'], 'Medium'); assert.equal(rows.Status, 'Running'); await checkStatus('Running','positive'); await close();
    assert(await page.evaluate(() => window.lifeosTrackOpenTodayItem('active', 'paused', 0)));await checkStatus('Paused','paused');await close();
    await page.locator('#todayAPlus .ap-header button').click(); rows = await read('linked', '08'); assert.equal(rows['Current planned time'], '1h 30m'); assert.equal(rows['Focus level'], 'High');
    if(process.env.TODAY_DETAIL_TITLE_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-title-light.png'})}
    if(process.env.TODAY_DETAIL_IDLE_CATEGORY_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-idle-category-light.png'})}
    if(process.env.TODAY_DETAIL_DATE_LABEL_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-date-label-light.png'})}
    await compactActions();
    await captureVisual('light');
    if(process.env.TODAY_DETAIL_HEADER_ACTIONS_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-detail-header-actions-light.png'});
    if(process.env.TODAY_DETAIL_LEGIBILITY_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-detail-legibility-light.png'});
    if(process.env.TODAY_DETAIL_REFERENCE_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-detail-reference-light.png'});
    await narrowEvidence('light');
    await checkStatus('Finished','positive');
    if(process.env.TODAY_DETAIL_MOVE_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-move-light.png'})}
    if(process.env.TODAY_DETAIL_ACTIONS_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-actions-light.png'})}
    if(process.env.TODAY_DETAIL_COMPACT_CATEGORY_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-compact-category-light.png'})}
    if(process.env.TODAY_DETAIL_STATUS_CAPTURE){await page.locator('#loCADialog .ca-sheet').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:'docs/design/today/current/v1-detail-status-light.png'})}
    if (process.env.TODAY_LINKED_DETAIL_CAPTURE || process.env.TODAY_DETAIL_CATEGORY_CAPTURE) { await page.locator('#loCADialog .ca-sheet').evaluate(node => { node.scrollTop = 0; }); await page.screenshot({ path: 'docs/design/today/current/' + (process.env.TODAY_DETAIL_CATEGORY_CAPTURE ? 'v1-detail-category-inline-light.png' : 'v1-detail-linked-light.png') }); }
    await close();assert(await page.evaluate(()=>window.lifeosTrackOpenTodayItem('active','running-linked',0)));await checkStatus('Running','positive');await close();assert(await page.evaluate(()=>window.lifeosTrackOpenTodayItem('active','paused',0)));await checkStatus('Paused','paused');await close();
    await page.locator('#apTab0').click();await read('linked','08');assert.equal(await page.locator('#caDialogTitle').innerText(),'Activity details','A detail opened from Overview is not mislabeled as Timeline');assert((await page.locator('[data-ca-today-date-current]').innerText()).includes('Timeline'),'Other tabs retain the visible Timeline destination');await close();
    assert(await page.evaluate(()=>window.lifeosTrackOpenTodayItem('plan','linked-plan',Date.parse('2026-11-26T08:00:00+01:00'))));const plannedStatus=page.locator('#caDialogBody .ca-record-detail').filter({has:page.locator('span',{hasText:'Status'})}).locator('strong');assert.equal(await plannedStatus.innerText(),'Planned');assert(!(await plannedStatus.evaluate(node=>node.classList.contains('ca-today-status'))),'A planned commitment is not presented as a completed record');await close();
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Inspection does not modify sessions or plans');
    const autumn = await browser.newContext({ viewport: { width: 393, height: 780 }, timezoneId: 'Europe/Stockholm' });
    try {
      const dst = await autumn.newPage(); dst.on('pageerror', error => errors.push(error.message)); await dst.route('**/*', serve);
      const now = new Date('2026-10-25T12:00:00+01:00'); await dst.clock.install({ time: now }); await dst.clock.setFixedTime(now);
      await dst.addInitScript(() => {
        const start = Date.parse('2026-10-25T03:30:00+01:00'), end = Date.parse('2026-10-25T04:00:00+01:00');
        const session = { id: 'dst-session', name: 'DST synthetic activity', status: 'finished', startAt: start, endAt: end, createdAt: start, segments: [{ start, end }], plannedId: 'dst-plan' };
        const plan = { id: 'dst-plan', sessionId: 'dst-session', name: 'DST synthetic plan', startAt: Date.parse('2026-10-25T01:30:00+02:00'), endAt: Date.parse('2026-10-25T03:30:00+01:00'), status: 'planned' };
        const a=Date.parse('2026-10-25T02:10:00+02:00'),b=Date.parse('2026-10-25T02:10:00+01:00'),repeat={id:'dst-repeat',name:'Repeated clock time',status:'finished',startAt:a,endAt:b,createdAt:a,segments:[{start:a,end:b}]};
        localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [session,repeat], schedule: [plan], events: [], todos: [] }));
      });
      await dst.goto(origin + '/'); await dst.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTrackOpenTodayItem);
      const beforeDst = await dst.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
      assert(await dst.evaluate(() => window.lifeosTrackOpenTodayItem('record', 'dst-session', Date.parse('2026-10-25T03:30:00+01:00'))));
      const facts = await dst.locator('#caDialogBody .ca-record-detail').evaluateAll(items => Object.fromEntries(items.map(row => [row.querySelector('span')?.textContent, row.querySelector('strong')?.textContent])));
      assert.equal(facts['Current planned time'], '3h', 'A linked plan across the autumn clock change uses elapsed milliseconds');
      await dst.locator('#loCADialog [data-ca-close]').last().click();assert(await dst.evaluate(() => window.lifeosTrackOpenTodayItem('record','dst-repeat',Date.parse('2026-10-25T02:10:00+02:00'))));const repeated=await dst.locator('#caDialogBody .ca-record-detail').evaluateAll(items=>Object.fromEntries(items.map(row=>[row.querySelector('span')?.textContent,row.querySelector('strong')?.textContent])));assert(repeated['Start time'].includes('UTC+02:00'));assert(repeated['End time'].includes('UTC+01:00'));assert((await dst.locator('.ca-today-identity small').innerText()).includes('UTC+02:00–02:10 UTC+01:00'),'Repeated clock times are distinguished');
      assert.equal(await dst.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), beforeDst);
    } finally { await autumn.close(); }
    assert.deepEqual(errors, []); console.log('Today activity details show only unambiguous saved plan and focus evidence');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
