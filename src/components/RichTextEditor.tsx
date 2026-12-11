import { useEffect } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import { BODY_MAX, bodyTextLength } from '../lib/articles'

/** Rich-text editor (TipTap): bold, italic, headings, lists, links,
 *  clear formatting. Body is stored as HTML; the 10,000-character
 *  limit counts the plain text, not the HTML tags. */
export default function RichTextEditor({
  value,
  onChange,
}: {
  value: string
  onChange: (html: string) => void
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Link.configure({ openOnClick: false }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          'min-h-64 rounded-xl border border-line bg-surface px-4 py-3 text-ink shadow-sm focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/50',
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  })

  // Keep the editor in sync when the parent loads an existing article.
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value, { emitUpdate: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor])

  if (!editor) return null
  const length = bodyTextLength(editor.getHTML())

  function setLink() {
    const previous = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('Link URL (https://…)', previous ?? 'https://')
    if (url === null) return
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  const btn = (active: boolean) =>
    `rounded-lg border px-2.5 py-1.5 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-gold-500/60 ${active ? 'border-maroon-700 bg-maroon-700 text-white' : 'border-line bg-surface text-ink hover:border-gold-500'}`

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5 rounded-xl border border-line bg-paper/60 p-2 dark:bg-black/20">
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive('bold'))}>
          <strong>B</strong>
        </button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive('italic'))}>
          <em>I</em>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btn(editor.isActive('heading', { level: 2 }))}
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btn(editor.isActive('heading', { level: 3 }))}
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btn(editor.isActive('bulletList'))}
        >
          • List
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btn(editor.isActive('orderedList'))}
        >
          1. List
        </button>
        <button type="button" onClick={setLink} className={btn(editor.isActive('link'))}>
          Link
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
          className={btn(false)}
        >
          Clear formatting
        </button>
      </div>
      <EditorContent editor={editor} />
      <p className={`mt-2 text-sm ${length > BODY_MAX ? 'font-semibold text-red-700 dark:text-red-300' : 'text-muted'}`}>
        {length} / {BODY_MAX} characters
        {length > BODY_MAX ? ' — over the limit, shorten the article before saving.' : ''}
      </p>
    </div>
  )
}
