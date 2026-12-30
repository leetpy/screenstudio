// Preview pages run in a sandbox without shared storage.
const preferences = ['night', 'large', 'still']
function deskLink(href) {
  const url = new URL(href, location.href)
  for (const key of preferences) {
    if (document.documentElement.classList.contains(key)) url.searchParams.set(key, '1')
    else url.searchParams.delete(key)
  }
  return url.href
}
;(() => {
  const root = document.documentElement
  const params = new URLSearchParams(location.search)
  for (const key of preferences) {
    const control = document.querySelector('[data-pref="'+key+'"]')
    root.classList.toggle(key, params.get(key) === '1')
    if (!control) continue
    control.checked = root.classList.contains(key)
    control.onchange = () => root.classList.toggle(key, control.checked)
  }
  const sheet = document.querySelector('.dd-sheet')
  if (sheet) {
    const add = document.querySelector('.dd .add')
    add.setAttribute('aria-haspopup','dialog')
    add.onclick = event => {
      event.preventDefault()
      sheet.showModal()
    }
    let start
    sheet.addEventListener('touchstart', e => { start = e.touches[0].clientY }, {passive:true})
    sheet.addEventListener('touchend', e => {
      if (e.changedTouches[0].clientY - start > 70 && !sheet.scrollTop) sheet.close()
    })
    sheet.onclick = e => {
      if (e.target === sheet && e.clientY < sheet.getBoundingClientRect().top) sheet.close()
    }
  }
  document.addEventListener('click', e => {
    const link = e.target.closest('.dd a[href]')
    if (link && !e.defaultPrevented) link.href = deskLink(link.href)
  })
})()

;(() => {
  const reminder = document.querySelector('#remind')
  reminder?.addEventListener('submit', event => {
    event.preventDefault()
    const { task, time } = reminder.elements
    const result = reminder.querySelector('output')
    if (!task.value.trim()) {
      result.textContent = '请先填写提醒内容'
      task.focus()
      return
    }
    result.textContent = '已添加到本页 · ' + task.value.trim() + ' · ' + time.value
  })

  const picker = document.querySelector('[data-image-picker]')
  if (!picker) return
  const status = document.querySelector('#image-status')
  const preview = document.querySelector('#scan-preview')
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.hidden = true
  picker.after(input)
  picker.onclick = () => input.click()
  let clearStatus
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    input.value = ''
    clearTimeout(clearStatus)
    picker.disabled = true
    status.textContent = '正在读取图片…'
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.alt = preview ? '扫描件预览' : '笔记附件'
      image.src = url
      await image.decode()
      if (preview) {
        preview.replaceChildren(image)
        picker.lastChild.textContent = '更换扫描件'
      } else {
        const body = document.querySelector('#body')
        body.append(image)
        body.dispatchEvent(new Event('input', { bubbles: true }))
      }
      status.textContent = preview ? '已载入预览' : '图片已插入笔记末尾'
    } catch {
      status.textContent = '无法读取图片，请重新选择 JPG 或 PNG 图片'
    } finally {
      URL.revokeObjectURL(url)
      picker.disabled = false
      if (!preview) clearStatus = setTimeout(() => { status.textContent = '' }, 4500)
    }
  }
})()
