import * as m from 'monaco-editor/esm/vs/editor/edcore.main.js'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/go/go.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/rust/rust.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/markdown/markdown.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution.js'
import {useEffect,useLayoutEffect,useRef} from 'react'
import {useLatest} from './shared'
import {loadTypography,resolveStacks,TYPO_EVENT} from './typography'

self.MonacoEnvironment={getWorker:()=>new Worker('/editor.worker.js')}
// Monaco themes are global. Read the same palette as the trace and switch it
// once per theme, without replacing models or clearing edits and undo history.
const installed=new Set()
function applyPalette(){
  const light=document.documentElement.dataset.theme==='light'
  const id=light?'edge-lab-v2-light':'edge-lab-v2'
  if(!installed.has(id)){
    const palette=getComputedStyle(document.documentElement)
    const color=k=>palette.getPropertyValue('--'+k).trim()
    const tokens={keyword:'keyword','keyword.type':'type',type:'type',identifier:'plain',number:'num',function:'func',
      string:'str',comment:'comment',operator:'plain',delimiter:'plain','keyword.directive':'keyword'}
    m.editor.defineTheme(id,{
      base:light?'vs':'vs-dark',inherit:true,
      rules:Object.entries(tokens).map(([token,key])=>({token,foreground:color('syn-'+key).slice(1)})),
      colors:{
        'editor.background':color('surface-editor'),'editor.foreground':color('syn-plain'),
        'editorLineNumber.foreground':color('text-muted'),'editorLineNumber.activeForeground':color('accent'),
        'editor.lineHighlightBackground':color('editor-line'),'editor.lineHighlightBorder':'#00000000',
        'editor.selectionBackground':color('editor-selection'),'editor.inactiveSelectionBackground':color('editor-idle-selection'),
        'editorCursor.foreground':color('accent'),'editorIndentGuide.background1':color('editor-guide'),
        'editorIndentGuide.activeBackground1':color('editor-focus-guide'),'editorWidget.background':color('surface-elevated'),
        'editorWidget.border':color('editor-menu'),'editorSuggestWidget.selectedBackground':color('editor-pick'),
        'focusBorder':color('accent'),'editorError.foreground':color('danger'),
        'editorBracketHighlight.foreground1':color('syn-func'),'editorBracketHighlight.foreground2':color('syn-keyword'),
        'editorBracketHighlight.foreground3':color('syn-type')
      }
    })
    installed.add(id)
  }
  m.editor.setTheme(id)
  return id
}
new MutationObserver(applyPalette).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
let index=0
export default function Editor(props){
  const container=useRef(),editor=useRef(),silent=useRef(false),latest=useLatest(props)
  const {value,filename,font=15,wrap=true,readOnly=false,markers=[],highlight,handle,language='cpp',ariaLabel}=props
  useLayoutEffect(()=>{
    const model=m.editor.createModel(value,language,m.Uri.file('/edgelab/'+(++index)+'/'+filename))
    const typo=loadTypography()
    const {codeStack}=resolveStacks(typo)
    const e=m.editor.create(container.current,{
      model,theme:applyPalette(),fontFamily:codeStack||getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim(),
      fontWeight:String(typo.codeWeight||400),
      fontSize:font,lineHeight:Math.round(font*1.74),fontLigatures:false,tabSize:4,insertSpaces:true,
      // Disposing Monaco 0.52 while its 50 ms word scan is pending can reject an orphaned promise.
      // Keep selected-text highlighting and skip this background scan for fast-changing files.
      occurrencesHighlight:(filename.startsWith('library/')||filename.startsWith('bench/'))?'off':'singleFile',selectionHighlight:true,
      automaticLayout:true,readOnly,domReadOnly:readOnly,scrollBeyondLastLine:false,scrollBeyondLastColumn:4,
      minimap:{enabled:false},lineNumbersMinChars:readOnly?4:3,glyphMargin:false,lineDecorationsWidth:14,
      padding:{top:17,bottom:18},smoothScrolling:true,roundedSelection:true,dragAndDrop:false,
      wordWrap:wrap?'on':'off',wrappingIndent:'indent',wrappingStrategy:'advanced',mouseWheelZoom:false,
      stickyScroll:{enabled:false},links:false,contextmenu:true,codeLens:false,showFoldingControls:'mouseover',
      cursorBlinking:'smooth',cursorSmoothCaretAnimation:'on',cursorSurroundingLines:2,renderLineHighlight:readOnly?'none':'line',
      scrollbar:{verticalScrollbarSize:9,horizontalScrollbarSize:9,useShadows:false,alwaysConsumeMouseWheel:false},
      overviewRulerBorder:false,overviewRulerLanes:0,hideCursorInOverviewRuler:true,renderValidationDecorations:'on',
      unicodeHighlight:{ambiguousCharacters:false,nonBasicASCII:false,invisibleCharacters:true},
      quickSuggestions:{other:'on',comments:'off',strings:'off'},suggest:{showWords:true},wordBasedSuggestions:'currentDocument',
      fixedOverflowWidgets:true,ariaLabel:ariaLabel||(readOnly?'SENSORLAB 代码阅读器':'C++ 代码编辑器')
    })
    editor.current=e
    if(handle)handle.current=e
    const line=readOnly?1:Math.max(1,value.split('\n').findIndex(s=>s.includes('return '))+1)
    e.setPosition({lineNumber:line,column:Math.min(model.getLineMaxColumn(line),12)})
    latest.current.onCursor?.(e.getPosition())
    // Never fire onSelection / popup re-renders while the primary mouse button is held down dragging:
    // popping a floating card mid-drag steals pointer events and interrupts selection after ~2 chars.
    let mouseDragging=false,selTimer=0
    const hostEl=container.current
    const reportSelection=()=>{
      if(!latest.current.onSelection||!editor.current)return
      const sel=e.getSelection()
      if(!sel||sel.isEmpty()){latest.current.onSelection('',null);return}
      const text=model.getValueInRange(sel)
      if(!text.trim()){latest.current.onSelection(text,null);return}
      const startPos=sel.getStartPosition(),endPos=sel.getEndPosition()
      const topPt=e.getScrolledVisiblePosition(startPos),botPt=e.getScrolledVisiblePosition(endPos)
      const p=topPt||botPt,b=botPt||topPt
      const info=p?{top:p.top,left:p.left,bottom:b.top+b.height,height:b.height,startLine:startPos.lineNumber,endLine:endPos.lineNumber}:
        {top:12,left:12,bottom:36,height:24,startLine:startPos.lineNumber,endLine:endPos.lineNumber}
      latest.current.onSelection(text,info)
    }
    const onDragStart=ev=>{
      if(ev.button!==0||mouseDragging)return
      mouseDragging=true
      clearTimeout(selTimer)
      // Hide any stale floating card immediately so it cannot intercept the new drag gesture
      if(latest.current.onSelection)latest.current.onSelection('',null)
    }
    const onDragEnd=()=>{
      if(!mouseDragging)return
      mouseDragging=false
      latest.current.onCursor?.(e.getPosition())
      clearTimeout(selTimer)
      selTimer=setTimeout(reportSelection,0)
    }
    hostEl?.addEventListener('pointerdown',onDragStart,true)
    hostEl?.addEventListener('mousedown',onDragStart,true)
    window.addEventListener('pointerup',onDragEnd,true)
    window.addEventListener('pointercancel',onDragEnd,true)
    window.addEventListener('mouseup',onDragEnd,true)
    window.addEventListener('blur',onDragEnd)
    const changes=e.onDidChangeModelContent(()=>{if(!silent.current)latest.current.onChange?.(e.getValue())})
    e.onDidChangeCursorPosition(({position})=>{if(!mouseDragging)latest.current.onCursor?.(position)})
    e.onDidChangeCursorSelection(()=>{if(!mouseDragging)reportSelection()})
    e.onDidScrollChange(()=>{if(!mouseDragging){const sel=e.getSelection();if(sel&&!sel.isEmpty())reportSelection()}})
    if(!readOnly){
      e.addCommand(m.KeyMod.CtrlCmd|m.KeyCode.Enter,()=>latest.current.run?.())
      e.addCommand(m.KeyMod.CtrlCmd|m.KeyCode.KeyS,()=>latest.current.save?.())
    }
    return ()=>{
      clearTimeout(selTimer)
      hostEl?.removeEventListener('pointerdown',onDragStart,true)
      hostEl?.removeEventListener('mousedown',onDragStart,true)
      window.removeEventListener('pointerup',onDragEnd,true)
      window.removeEventListener('pointercancel',onDragEnd,true)
      window.removeEventListener('mouseup',onDragEnd,true)
      window.removeEventListener('blur',onDragEnd)
      changes.dispose();if(handle)handle.current=null;editor.current=null;e.dispose();model.dispose()
    }
  },[filename,language])
  useLayoutEffect(()=>{
    const e=editor.current
    if(e&&e.getValue()!==value){
      silent.current=true
      e.pushUndoStop()
      e.executeEdits('external',[{range:e.getModel().getFullModelRange(),text:value,forceMoveMarkers:true}])
      e.pushUndoStop()
      silent.current=false
    }
  },[value])
  useEffect(()=>editor.current?.updateOptions({fontSize:font,lineHeight:Math.round(font*1.74),wordWrap:wrap?'on':'off'}),[font,wrap])
  useEffect(()=>{
    const onTypo=ev=>{
      const cfg=ev.detail||loadTypography()
      const {codeStack}=resolveStacks(cfg)
      editor.current?.updateOptions({fontFamily:codeStack,fontWeight:String(cfg.codeWeight||400)})
    }
    window.addEventListener(TYPO_EVENT,onTypo)
    return()=>window.removeEventListener(TYPO_EVENT,onTypo)
  },[])
  useEffect(()=>{
    const model=editor.current?.getModel()
    if(!model)return
    m.editor.setModelMarkers(model,'edgelab',markers.map(t=>({
      startLineNumber:t.line,startColumn:t.column,endLineNumber:t.line,endColumn:t.column+Math.max(1,(t.message.match(/'([^']+)'/)?.[1]||'').length),
      message:t.message,severity:t.severity==='error'?m.MarkerSeverity.Error:m.MarkerSeverity.Warning
    })))
  },[markers,value])
  useEffect(()=>{
    const e=editor.current
    if(!highlight||!e)return
    const [start,end]=highlight
    const dec=e.createDecorationsCollection([{range:new m.Range(start,1,end,1),options:{isWholeLine:true,className:'codeHighlight',linesDecorationsClassName:'codeRibbon'}}])
    const go=()=>{e.layout();e.revealLineNearTop(start,0)}
    go()
    const timer=setTimeout(go,125)
    return()=>{clearTimeout(timer);if(editor.current)dec.clear()}
  },[highlight?.[0],highlight?.[1]])
  return <div ref={container} className="monacoHost"/>
}
