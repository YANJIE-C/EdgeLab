/* EdgeLab for Zotero. This extension never receives a path or arbitrary JS from the client. */
const endpoint = '/edgelab/v1'
const extensionID = 'edgelab-bridge@edgelab.local'
let active = false, token = '', tokenFile = '', bridgeVersion = '', handler
function install() {}
function uninstall() {}

class RequestError extends Error {}
function requireValue(value, message = '请求参数无效。') {
  if (!value) throw new RequestError(message)
}
function clean(value, limit, empty = false) {
  requireValue(typeof value === 'string' && value.length <= limit && !value.includes('\0'), '文本过长或包含无效字符。')
  value = value.trim()
  requireValue(empty || value, '请填写名称或内容。')
  return value
}
function library() { return Zotero.Libraries.userLibraryID }
function folder(key, deleted = false) {
  requireValue(typeof key === 'string' && /^[A-Z0-9]{8}$/.test(key), '分类编号无效。')
  const f = Zotero.Collections.getByLibraryAndKey(library(), key)
  requireValue(f && !!f.deleted === deleted, '该分类已变动，请刷新文库。')
  return f
}
function topItem(key, deleted = false) {
  requireValue(typeof key === 'string' && /^[A-Z0-9]{8}$/.test(key), '文献编号无效。')
  const i = Zotero.Items.getByLibraryAndKey(library(), key)
  requireValue(i && !i.parentID && !!i.deleted === deleted && (i.isRegularItem() || i.isPDFAttachment()), '条目已变动，请刷新文库。')
  return i
}
function checkFolderName(title, parent, key) {
  let cur = parent
  const seen = new Set()
  while (cur) {
    requireValue(cur !== key && !seen.has(cur), '不能把分类移动到它自己或它的子分类下。')
    seen.add(cur)
    cur = folder(cur).parentKey
  }
  const same = Zotero.Collections.getByLibrary(library(), true).some(c =>
    !c.deleted && c.key !== key && (c.parentKey || '') === parent && c.name.toLowerCase() === title.toLowerCase())
  requireValue(!same, '这个位置已有同名分类。')
}
function checkFolderRev(f, expected) {
  requireValue(expected && expected.title === f.name && (expected.parent || '') === (f.parentKey || ''), 'Zotero 中的分类已变化，请刷新后再试。')
}
function checkItemRev(item, expected) {
  const data = item.toJSON()
  requireValue(expected && expected.modified === data.dateModified && expected.version === item.clientVersion &&
    expected.title === (data.title || ''), 'Zotero 条目有新变化，请刷新后再试。')
}
async function saveCollection(p) {
  const create = p.op === 'collectionAdd', restore = p.op === 'collectionRestore'
  const f = create ? new Zotero.Collection() : folder(p.key, restore)
  if (!create) checkFolderRev(f, p.expected)
  if (p.op === 'collectionTrash') {
    requireValue(!f.hasChildCollections(), '请先移动或删除子分类。')
    f.deleted = true
  }
  else {
    const title = restore ? f.name : clean(p.title, 160)
    const parent = restore ? (f.parentKey || '') : (p.parent || '')
    checkFolderName(title, parent, f.key)
    if (create) f.libraryID = library()
    if (restore) f.deleted = false
    else {
      f.name = title
      f.parentKey = parent || false
    }
  }
  await f.save({deleteItems:false})
  return {key:f.key}
}
async function assign(p) {
  requireValue(Array.isArray(p.keys) && p.keys.length && p.keys.length <= 100 && (p.from || p.to) && p.from !== p.to)
  const from = p.from && folder(p.from), to = p.to && folder(p.to)
  if (from) checkFolderRev(from, p.fromRev)
  if (to) checkFolderRev(to, p.toRev)
  const items = [...new Set(p.keys)].map(key => topItem(key))
  if (from) requireValue(items.every(i => i.getCollections().includes(from.id)), '有文献已不属于此分类，请先刷新。')
  for (const i of items) {
    if (to) i.addToCollection(to.id)
    if (from) i.removeFromCollection(from.id)
    await i.save()
  }
  return {count:items.length}
}
async function saveItem(p) {
  const create = p.op === 'itemAdd', restore = p.op === 'itemRestore'
  const i = create ? new Zotero.Item('journalArticle') : topItem(p.key, restore)
  if (create) i.libraryID = library()
  else checkItemRev(i, p.expected)
  if (restore || p.op === 'itemTrash') i.deleted = !restore
  else {
    requireValue(i.isRegularItem(), '请在 Zotero 中编辑独立 PDF 的附件信息。')
    const data = p.data
    requireValue(data && typeof data === 'object')
    if (create || Object.hasOwn(data, 'title')) i.setField('title', clean(data.title, 1000))
    const fields = {date:['date',100], doi:['DOI',500], abstract:['abstractNote',20000],venue:['publicationTitle',500]}
    for (const [name,[field,limit]] of Object.entries(fields)) {
      if (!Object.hasOwn(data, name)) continue
      const id = Zotero.ItemFields.getFieldIDFromTypeAndBase(i.itemTypeID,field) || Zotero.ItemFields.getID(field)
      requireValue(Zotero.ItemFields.isValidForType(id,i.itemTypeID), '此条目类型不支持该字段，请在 Zotero 中编辑。')
      i.setField(id,clean(data[name],limit,true))
    }
    if (create && data.authors) {
      const names = clean(data.authors,1200,true).split(/[;；\n]/).map(n => n.trim()).filter(Boolean)
      i.setCreators(names.map(name => ({creatorType:'author',name})))
    }
    if (Object.hasOwn(data,'tags')) {
      requireValue(Array.isArray(data.tags) && data.tags.length <= 150)
      const prev = new Map(i.getTags().map(t => [t.tag,t]))
      i.setTags([...new Set(data.tags.map(t => clean(t,180)))].map(tag => prev.get(tag) || {tag}))
    }
    if (create && p.parent) i.addToCollection(folder(p.parent).id)
  }
  await i.save()
  return {key:i.key}
}
async function trash() {
  const folders = (await Zotero.Collections.getDeleted(library())).map(f => ({
    kind:'collection',key:f.key,title:f.name,expected:{title:f.name,parent:f.parentKey || ''}
  }))
  const papers = (await Zotero.Items.getDeleted(library())).filter(i => !i.parentID && (i.isRegularItem() || i.isPDFAttachment())).map(i => {
    const d = i.toJSON()
    return {kind:'item',key:i.key,title:d.title || d.filename || 'PDF',expected:{title:d.title || '',modified:d.dateModified,version:i.clientVersion}}
  })
  return {entries:[...folders,...papers]}
}
function providers() {
  try {
    const services = Zotero.PDFTranslate?.api?.getServices?.() || []
    return [...new Set(services.filter(s => s.type === 'sentence' && /^[a-zA-Z0-9_-]{1,38}$/.test(s.id)).map(s => s.id))]
  } catch { return [] }
}
async function importPDF(p) {
  requireValue(p.confirmed === true && Zotero.Libraries.userLibrary.filesEditable, '个人库不能添加文件。')
  requireValue(/^[a-f0-9]{48}$/.test(p.stage) && typeof p.stage === 'string', '文件交接信息无效。')
  const name = clean(p.name,220)
  requireValue(!/[\\/:*?"<>|\u0000-\u001f]/.test(name) && /^[^.].*\.pdf$/i.test(name), '请用常规的 PDF 文件名。')
  const handoff = PathUtils.join(PathUtils.parent(tokenFile),'pdf-'+p.stage+'.pdf')
  const src = Zotero.File.pathToFile(handoff)
  requireValue(src.exists() && !src.isSymlink() && src.isFile() && src.fileSize>8 && src.fileSize<=134217728, '临时 PDF 不可用。请重新选择。')
  const header = new TextDecoder().decode(await IOUtils.read(handoff,{maxBytes:1024}))
  requireValue(header.includes('%PDF-'), '请选择 PDF 格式。')
  const options = {file:handoff,libraryID:library(),contentType:'application/pdf',fileBaseName:Zotero.File.getValidFileName(name.slice(0,-4)),title:name.slice(0,-4)}
  let owner
  if (p.owner) {
    owner = topItem(p.owner)
    requireValue(owner.isRegularItem(), '只能向普通文献条目添加附件。')
    requireValue(owner.clientVersion === p.ownerVersion, '文献已变动，请刷新后导入。')
    options.parentItemID = owner.id
  } else if (p.parent) {
    const target = folder(p.parent)
    checkFolderRev(target,p.parentRev)
    options.collections = [target.id]
  }
  const result = await Zotero.Attachments.importFromFile(options)
  requireValue(result && result.key, 'Zotero 导入没有完成。')
  return {key:owner?.key || result.key,pdf:result.key}
}
async function status() {
  const {AddonManager} = ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs')
  async function version(id) {
    const ext = await AddonManager.getAddonByID(id)
    return ext?.isActive ? ext.version : ''
  }
  return {
    bridge:bridgeVersion, zotero:Zotero.version, importPDF:!!Zotero.Libraries.userLibrary.filesEditable, providers:providers(),
    translate:typeof Zotero.PDFTranslate?.api?.translate === 'function' && await version('zoteropdftranslate@euclpts.com') || '',
    pdf2zh:typeof Zotero.pdf2zh?.hooks?.onDialogEvents === 'function' && await version('pdf2zh@guaguastandup.com') || ''
  }
}
async function translate(p) {
  const raw = clean(p.text, 4000)
  const api = Zotero.PDFTranslate?.api
  requireValue(typeof api?.translate === 'function', '请在 Zotero 中启用 Translate for Zotero。')
  const options = {pluginID:extensionID,langfrom:'en',langto:'zh-CN'}
  if (p.provider) {
    requireValue(providers().includes(p.provider), '所选翻译服务不可用，请刷新插件状态。')
    options.service = p.provider
  }
  const task = await api.translate(raw,options)
  requireValue(task && typeof task.result === 'string' && task.result.trim() && task.status !== 'fail' && task.status !== 'error',
    '翻译服务没有返回译文。请检查 Zotero 中的翻译设置。')
  return {text:task.result.slice(0,30000)}
}
async function pdf2zh(p) {
  const item = typeof p.key === 'string' && /^[A-Z0-9]{8}$/.test(p.key) && Zotero.Items.getByLibraryAndKey(library(),p.key)
  requireValue(item && item.isPDFAttachment() && !item.deleted && (!item.parentID || !Zotero.Items.get(item.parentID)?.deleted), '请选择个人库里可用的 PDF 原件。')
  requireValue(await item.fileExists(), '请先在 Zotero 中下载 PDF。')
  const hooks = Zotero.pdf2zh?.hooks
  requireValue(typeof hooks?.onDialogEvents === 'function', '未检测到兼容的 PDF2zh，请改用 Zotero 原生菜单。')
  const win = Zotero.getMainWindow(), pane = Zotero.getActiveZoteroPane()
  requireValue(win && pane, '请打开 Zotero 主窗口。')
  win.Zotero_Tabs?.select('zotero-pane')
  await pane.selectItems([item.id])
  const selected = pane.getSelectedItems()
  requireValue(selected.length === 1 && selected[0].id === item.id && pane === Zotero.getActiveZoteroPane(),
    '无法唯一选中这个 PDF。请在 Zotero 中手动翻译。')
  hooks.onDialogEvents('translatePDF')
  return {submitted:true}
}
async function execute(p) {
  requireValue(p && typeof p === 'object')
  if (p.op === 'status') return status()
  if (p.op === 'trash') return trash()
  requireValue(p.confirmed === true, '操作需要确认。')
  if (p.op === 'translate') return translate(p)
  if (p.op === 'pdf2zh') return pdf2zh(p)
  if (p.op === 'importPDF') return importPDF(p)
  requireValue(Zotero.Libraries.userLibrary.editable, '个人文库不可编辑。')
  return Zotero.DB.executeTransaction(async () => {
    switch (p.op) {
      case 'collectionAdd': case 'collectionEdit': case 'collectionTrash': case 'collectionRestore': return saveCollection(p)
      case 'assign': return assign(p)
      case 'itemAdd': case 'itemEdit': case 'itemTrash': case 'itemRestore': return saveItem(p)
      default: throw new RequestError('此操作不受支持。')
    }
  })
}
async function setup(version) {
  await Zotero.initializationPromise
  if (!active || !Zotero.Prefs.get('httpServer.localAPI.enabled')) return
  const port = Zotero.Prefs.get('httpServer.port')
  const home = Services.dirsvc.get('Home', Components.interfaces.nsIFile).path
  const folderPath = PathUtils.join(home,'.edgelab-zotero')
  await IOUtils.makeDirectory(folderPath,{permissions:0o700})
  bridgeVersion = version
  token = (String(Services.uuid.generateUUID())+String(Services.uuid.generateUUID())).replace(/[^a-f0-9]/gi,'')
  tokenFile = PathUtils.join(folderPath,'bridge-'+port+'.json')
  handler = class {
    supportedMethods = ['POST']
    supportedDataTypes = ['application/json']
    async init(req) {
      const headers = req.headers
      if (!active || !token || headers.origin || headers.referer || headers['x-edgelab-bridge'] !== token) {
        return [403,'application/json','{}']
      }
      try {
        const result = await execute(req.data)
        return [200,'application/json',JSON.stringify({ok:true,result})]
      } catch (e) {
        const error = e instanceof RequestError ? e.message : 'Zotero 未完成操作，请检查插件状态和文库设置。'
        return [400,'application/json',JSON.stringify({ok:false,error})]
      }
    }
  }
  if (!active) return
  Zotero.Server.Endpoints[endpoint] = handler
  await IOUtils.writeUTF8(tokenFile,JSON.stringify({token,version}),{tmpPath:tokenFile+'.tmp',permissions:0o600})
}
function startup({version}) {
  active = true
  setup(version).catch(() => Zotero.logError(new Error('EdgeLab could not initialize the local integration.')))
}
async function shutdown() {
  active = false
  if (Zotero.Server.Endpoints[endpoint] === handler) delete Zotero.Server.Endpoints[endpoint]
  if (tokenFile && token) {
    try {
      if (JSON.parse(await IOUtils.readUTF8(tokenFile)).token === token) await IOUtils.remove(tokenFile)
    } catch {}
  }
  token = ''
}
