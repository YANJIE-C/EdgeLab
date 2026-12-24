import {useEffect,useRef} from 'react'
import {RotateCcw,Type,X} from 'lucide-react'
import {useJournalState} from './contexts'
import {Btn,cx,Toggle} from './shared'
import {
  CODE_FONTS,CODE_WEIGHTS,TYPO_PRESETS,UI_FONTS,UI_WEIGHTS,
  isDefaultTypography,useTypography
} from './typography'

export function TypographyControls({compact=false}){
  const {typo,update,reset,isCustom}=useTypography()
  const {settings,changeSettings}=useJournalState()
  const codeSize=settings.font||16
  const uiWeightInfo=UI_WEIGHTS.find(w=>w.value===typo.uiWeight)||UI_WEIGHTS[1]
  const codeWeightInfo=CODE_WEIGHTS.find(w=>w.value===typo.codeWeight)||CODE_WEIGHTS[0]
  const px=(14*typo.uiScale/100).toFixed(1).replace(/\.0$/,'')
  const activePreset=TYPO_PRESETS.find(p=>
    p.id==='default'
      ?isDefaultTypography(typo)
      :Object.entries(p.patch).every(([k,v])=>typo[k]===v)
  )?.id

  return <div className={cx('typoControls',compact&&'compact')}>
    <div className="typoPresets" role="group" aria-label="快捷排版预设">
      {TYPO_PRESETS.map(p=><button key={p.id} type="button" data-testid={'typo-preset-'+p.id}
        className={cx(activePreset===p.id&&'active')} aria-pressed={activePreset===p.id}
        onClick={()=>update(p.patch)}>{p.label}</button>)}
    </div>

    <div className="typoPreview" aria-hidden="true">
      <div className="typoPreviewTitle">传值与引用 · 全局排版实时预览</div>
      <p>明确要原地累加的接口写作 <code className="inline-code">void add(int&amp; sum, int delta)</code>，文字清晰饱满更耐看。</p>
    </div>

    <div className="typoGroup">
      <label className="typoField">
        <span className="typoLabel"><b>界面与正文字体</b><small>应用于全站 6 个工作区</small></span>
        <select data-testid="typo-ui-font" aria-label="界面与正文字体" value={typo.uiFont} onChange={e=>update({uiFont:e.target.value})}>
          {UI_FONTS.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>
      {typo.uiFont==='custom'&&<label className="typoField">
        <span className="typoLabel"><b>本机字体名称</b><small>输入系统已安装的字体名</small></span>
        <input data-testid="typo-custom-font" type="text" placeholder="例如：LXGW WenKai、HarmonyOS Sans SC"
          value={typo.customFont} onChange={e=>update({customFont:e.target.value})}/>
      </label>}

      <div className="typoField">
        <span className="typoLabel"><b>正文字号大小</b><code className="typoReadout">{typo.uiScale}% · {px}px</code></span>
        <div className="typoRangeRow">
          <span>A-</span>
          <input data-testid="typo-ui-scale" aria-label="正文字号缩放" type="range" min="85" max="130" step="5"
            value={typo.uiScale} onChange={e=>update({uiScale:+e.target.value})}/>
          <span>A+</span>
        </div>
      </div>

      <div className="typoField">
        <span className="typoLabel"><b>正文字重（粗细）</b><code className="typoReadout">{uiWeightInfo.label}</code></span>
        <div className="typoSeg" role="group" aria-label="正文字重">
          {UI_WEIGHTS.map(w=><button key={w.value} type="button" data-testid={'typo-weight-'+w.value}
            className={cx(typo.uiWeight===w.value&&'active')} aria-pressed={typo.uiWeight===w.value}
            onClick={()=>update({uiWeight:w.value})}>{w.short}</button>)}
        </div>
      </div>
    </div>

    <div className="typoGroup">
      <label className="typoField">
        <span className="typoLabel"><b>代码与编辑器字体</b><small>同步 Monaco 与行内代码</small></span>
        <select data-testid="typo-code-font" aria-label="代码字体" value={typo.codeFont} onChange={e=>update({codeFont:e.target.value})}>
          {CODE_FONTS.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>

      <div className="typoSplit">
        <div className="typoField">
          <span className="typoLabel"><b>代码字号</b><code className="typoReadout">{codeSize}px</code></span>
          <input data-testid="typo-code-size" aria-label="代码字号" type="range" min="12" max="24" step="1"
            value={codeSize} onChange={e=>changeSettings({font:+e.target.value})}/>
        </div>
        <div className="typoField">
          <span className="typoLabel"><b>代码粗细</b><code className="typoReadout">{codeWeightInfo.short}</code></span>
          <div className="typoSeg cols3" role="group" aria-label="代码字重">
            {CODE_WEIGHTS.map(w=><button key={w.value} type="button" data-testid={'typo-code-weight-'+w.value}
              className={cx(typo.codeWeight===w.value&&'active')} aria-pressed={typo.codeWeight===w.value}
              onClick={()=>update({codeWeight:w.value})}>{w.short}</button>)}
          </div>
        </div>
      </div>
    </div>

    <div className="typoSwitchRow">
      <span>
        <b>译文跟随全局字体</b>
        <small>{typo.applyTrans?'论文译文已同步使用上方所选全局字体':'默认保持论文译文为宋体，仅同步字号与粗细'}</small>
      </span>
      <Toggle label="译文跟随全局字体" value={typo.applyTrans} onChange={applyTrans=>update({applyTrans})}/>
    </div>

    <div className="typoFoot">
      <small>设置自动保存在本机并立即生效</small>
      <Btn data-testid="typo-reset" icon={RotateCcw} look="outline" className="mini"
        disabled={!isCustom&&codeSize===16}
        onClick={()=>{reset();if(codeSize!==16)changeSettings({font:16})}}>恢复默认</Btn>
    </div>
  </div>
}

export default function TypographyPopover({open,onClose,anchorRef}){
  const ref=useRef(null)
  useEffect(()=>{
    if(!open)return
    const onDown=e=>{
      if(ref.current?.contains(e.target)||anchorRef?.current?.contains(e.target))return
      onClose()
    }
    const onKey=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();anchorRef?.current?.focus()}
    }
    window.addEventListener('pointerdown',onDown,true)
    window.addEventListener('keydown',onKey,true)
    return()=>{
      window.removeEventListener('pointerdown',onDown,true)
      window.removeEventListener('keydown',onKey,true)
    }
  },[open,onClose,anchorRef])

  if(!open)return null
  return <div ref={ref} data-testid="typography-popover" className="typoPopover" role="region" aria-label="全局字体与排版设置">
    <div className="typoPopHead">
      <Type size={15}/>
      <b>全局字体与排版</b>
      <Btn icon={X} size={15} className="square" title="关闭排版面板 (Esc)" onClick={onClose}/>
    </div>
    <div className="typoPopBody scroll">
      <TypographyControls compact/>
    </div>
  </div>
}
