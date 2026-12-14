import { useRef, useState, useLayoutEffect, type KeyboardEvent } from 'react'
import { cleanInput } from './hooks'
import { Icon } from './icons'
import { useDismiss, useMenu } from './ui'

type Option = { value: string; label: string }

interface Props {
  name: string
  value: string
  options: Option[]
  onChange: (value: string) => void
  // Supplying a placeholder enables free text and substring suggestions.
  placeholder?: string
}

function matchLabel(label: string, query: string) {
  const start = label.toLowerCase().indexOf(query)
  if (!query || start < 0) return label
  const end = start + query.length
  return <>{label.slice(0, start)}<mark>{label.slice(start, end)}</mark>{label.slice(end)}</>
}

// Focus stays on the field. Typing never preselects a suggestion: Enter
// submits the partial filter unless the user explicitly navigated the list.
export function FilterCombo({ name, value, options, onChange, placeholder }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const id = 'f-' + name
  const editable = placeholder !== undefined
  const current = cleanInput(value, 'name') ?? ''
  const query = editable ? current : ''
  const matches = query ? options.filter(o => o.value.toLowerCase().includes(query)) : options
  const selected = matches.findIndex(o => o.value.toLowerCase() === current)
  const expanded = open && matches.length > 0
  const list = useMenu<HTMLUListElement>(expanded)

  function close() {
    setOpen(false)
    setActive(-1)
  }
  function toggle() {
    if (expanded) close()
    else {
      setActive(editable ? -1 : selected)
      setOpen(true)
    }
  }
  // Empties the free-text field in one click and leaves the full list open,
  // as a click anywhere else in the field would.
  function clear() {
    onChange('')
    setActive(-1)
    setOpen(true)
    input.current?.focus()
  }
  function choose(option: Option) {
    onChange(option.value)
    close()
  }
  useDismiss(expanded, close, root)

  useLayoutEffect(() => {
    if (!expanded || !list.current) return
    const menu = list.current
    const row = menu.children[active]
    if (row) row.scrollIntoView({ block: 'nearest' })
    else menu.scrollTop = 0
  }, [active, expanded, query, list])

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey) return
    const key = event.key
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (!matches.length) return
      event.preventDefault()
      const index = expanded || editable ? active : selected
      const last = matches.length - 1
      setActive(key === 'ArrowDown' ? (index + 1) % matches.length : index <= 0 ? last : index - 1)
      setOpen(true)
    } else if (expanded && matches[active] && (key === 'Enter' || key === ' ')) {
      event.preventDefault()
      choose(matches[active])
    } else if (editable && key === 'Tab' && !event.shiftKey && query && matches.length && selected < 0) {
      // Tab completes the typed text to the highlighted suggestion, else the
      // first one ("pump" -> "pumpswap"), and keeps focus here; once the
      // value is a full option, Tab moves on as usual.
      event.preventDefault()
      choose(matches[active] ?? matches[0])
    } else if (editable && key === 'Enter') {
      close()
    } else if (!editable && key.length === 1 && key !== ' ') {
      const prefix = cleanInput(key, 'name')
      const option = prefix && options.find(o => o.label.toLowerCase().startsWith(prefix))
      if (option) choose(option)
    } else if (editable && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) {
      setActive(-1)
    }
  }

  const field = {
    id, name, role: 'combobox', 'aria-expanded': expanded,
    'aria-controls': expanded ? id + '-list' : undefined,
    'aria-activedescendant': expanded && matches[active] ? id + '-' + active : undefined,
    onKeyDown, onBlur: close,
  }
  return (
    <div className="combo" ref={root}>
      {editable ? (
        <>
          <input {...field} ref={input} value={value} placeholder={placeholder} autoComplete="off"
            spellCheck={false} autoCapitalize="none" aria-autocomplete="list"
            onClick={() => setOpen(true)}
            onChange={e => {
              onChange(e.target.value)
              setActive(-1)
              setOpen(true)
            }} />
          {value && (
            <button type="button" className="combo-clear" tabIndex={-1} aria-label="Clear"
              onMouseDown={e => e.preventDefault()} onClick={clear}>
              <Icon name="close" />
            </button>
          )}
        </>
      ) : (
        <button {...field} type="button" className="combo-select" onClick={toggle}>
          {matches[selected]?.label ?? value}
          <Icon name="chevronDown" />
        </button>
      )}
      {expanded && (
        <ul className="options" id={id + '-list'} role="listbox" aria-labelledby={id + '-label'} ref={list}
          onMouseDown={e => e.preventDefault()}>
          {matches.map((option, i) => (
            <li key={option.value} id={id + '-' + i} role="option" aria-selected={selected === i}
              className={active === i ? 'option active' : 'option'} onClick={() => choose(option)}>
              <span>{matchLabel(option.label, query)}</span>
              {selected === i && <Icon name="check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
