import { useState, useRef, useEffect } from 'react'

interface RichTextEditorProps {
    value: string
    onChange: (value: string) => void
    placeholder?: string
    minHeight?: string
    templates?: { name: string; content: string }[]
}

export default function RichTextEditor({
    value,
    onChange,
    placeholder = 'Digite aqui...',
    minHeight = '120px',
    templates = []
}: RichTextEditorProps) {
    const editorRef = useRef<HTMLDivElement>(null)
    const [showTemplates, setShowTemplates] = useState(false)
    const isInitialized = useRef(false)

    // Inicializar conteúdo apenas uma vez
    useEffect(() => {
        if (editorRef.current && !isInitialized.current && value) {
            editorRef.current.innerHTML = value
            isInitialized.current = true
        }
    }, [value])

    // Executar comando de formatação
    const execCommand = (command: string, cmdValue?: string) => {
        document.execCommand(command, false, cmdValue)
        editorRef.current?.focus()
        syncContent()
    }

    // Sincronizar conteúdo do editor com o estado
    const syncContent = () => {
        if (editorRef.current) {
            onChange(editorRef.current.innerHTML)
        }
    }

    // Aplicar template
    const applyTemplate = (content: string) => {
        if (editorRef.current) {
            editorRef.current.innerHTML = content
            onChange(content)
            // Posicionar cursor no final
            const range = document.createRange()
            const selection = window.getSelection()
            range.selectNodeContents(editorRef.current)
            range.collapse(false)
            selection?.removeAllRanges()
            selection?.addRange(range)
            editorRef.current.focus()
        }
        setShowTemplates(false)
    }

    return (
        <div className="rich-text-editor">
            {/* Toolbar */}
            <div className="flex items-center gap-1 p-2 bg-gray-50 border border-gray-200 rounded-t-lg">
                {/* Formatação */}
                <button
                    type="button"
                    onClick={() => execCommand('bold')}
                    className="p-1.5 rounded hover:bg-gray-200 font-bold text-gray-700"
                    title="Negrito (Ctrl+B)"
                >
                    B
                </button>
                <button
                    type="button"
                    onClick={() => execCommand('italic')}
                    className="p-1.5 rounded hover:bg-gray-200 italic text-gray-700"
                    title="Itálico (Ctrl+I)"
                >
                    I
                </button>
                <button
                    type="button"
                    onClick={() => execCommand('underline')}
                    className="p-1.5 rounded hover:bg-gray-200 underline text-gray-700"
                    title="Sublinhado (Ctrl+U)"
                >
                    U
                </button>

                <div className="w-px h-5 bg-gray-300 mx-1"></div>

                {/* Listas */}
                <button
                    type="button"
                    onClick={() => execCommand('insertUnorderedList')}
                    className="p-1.5 rounded hover:bg-gray-200 text-gray-700"
                    title="Lista com marcadores"
                >
                    •
                </button>
                <button
                    type="button"
                    onClick={() => execCommand('insertOrderedList')}
                    className="p-1.5 rounded hover:bg-gray-200 text-gray-700"
                    title="Lista numerada"
                >
                    1.
                </button>

                <div className="w-px h-5 bg-gray-300 mx-1"></div>

                {/* Cores */}
                <div className="flex items-center gap-1">
                    <label className="relative cursor-pointer" title="Cor da fonte">
                        <span className="p-1.5 rounded hover:bg-gray-200 text-gray-700 text-sm font-bold flex items-center">
                            A
                            <span className="absolute bottom-0.5 left-1 right-1 h-0.5 bg-red-500 rounded"></span>
                        </span>
                        <input
                            type="color"
                            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                            onChange={(e) => execCommand('foreColor', e.target.value)}
                            defaultValue="#000000"
                        />
                    </label>
                    <label className="relative cursor-pointer" title="Cor de fundo">
                        <span className="p-1.5 rounded hover:bg-gray-200 text-gray-700 text-sm flex items-center">
                            <span className="w-4 h-4 bg-yellow-200 border border-gray-300 rounded text-xs flex items-center justify-center font-bold">A</span>
                        </span>
                        <input
                            type="color"
                            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                            onChange={(e) => execCommand('hiliteColor', e.target.value)}
                            defaultValue="#ffff00"
                        />
                    </label>
                </div>

                {templates.length > 0 && (
                    <>
                        <div className="w-px h-5 bg-gray-300 mx-1"></div>

                        {/* Templates */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setShowTemplates(!showTemplates)}
                                className="px-2 py-1 rounded hover:bg-gray-200 text-gray-700 text-sm flex items-center gap-1"
                            >
                                📋 Templates
                                <span className="text-xs">▼</span>
                            </button>

                            {showTemplates && (
                                <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-[200px]">
                                    {templates.map((template, index) => (
                                        <button
                                            key={index}
                                            type="button"
                                            onClick={() => applyTemplate(template.content)}
                                            className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 border-b border-gray-100 last:border-0"
                                        >
                                            {template.name}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* Editor */}
            <div
                ref={editorRef}
                contentEditable
                className="p-3 border border-t-0 border-gray-200 rounded-b-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                style={{ minHeight }}
                onInput={syncContent}
                onBlur={syncContent}
                data-placeholder={placeholder}
            />

            <style>{`
                .rich-text-editor [contenteditable]:empty:before {
                    content: attr(data-placeholder);
                    color: #9ca3af;
                    pointer-events: none;
                }
                .rich-text-editor [contenteditable] ul,
                .rich-text-editor [contenteditable] ol {
                    margin-left: 1.5rem;
                    padding-left: 0;
                }
                .rich-text-editor [contenteditable] ul {
                    list-style-type: disc;
                }
                .rich-text-editor [contenteditable] ol {
                    list-style-type: decimal;
                }
            `}</style>
        </div>
    )
}
