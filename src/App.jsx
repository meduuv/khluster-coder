import { useEffect, useMemo, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import {
  ArrowDownToLine,
  ArrowUp,
  Braces,
  Check,
  ChevronRight,
  Code2,
  Eye,
  FileCode2,
  FileJson,
  FileText,
  Folder,
  Gauge,
  Globe2,
  LoaderCircle,
  PanelLeftClose,
  Play,
  RefreshCw,
  Sparkles,
  TerminalSquare,
  WandSparkles,
  X
} from "lucide-react";

const initialFiles = {
  "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>New project</title>
  </head>
  <body>
    <main class="welcome">
      <span class="eyebrow">KH LUSTER / WORKSPACE</span>
      <h1>Your next idea starts here.</h1>
      <p>Describe a project above, or start editing this page.</p>
      <button id="start">Make something</button>
    </main>
  </body>
</html>`,
  "styles.css": `.welcome {
  min-height: 100vh;
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 18px;
  max-width: 760px;
  margin: auto;
  padding: 72px 32px;
  color: #f1f2f4;
  font-family: Inter, system-ui, sans-serif;
}

body {
  margin: 0;
  background: #111318;
}

.eyebrow {
  color: #a5aab6;
  font-size: 12px;
  letter-spacing: 0.16em;
}

h1 {
  margin: 0;
  font-size: clamp(42px, 8vw, 76px);
  letter-spacing: -0.065em;
}

p {
  color: #a5aab6;
  line-height: 1.7;
}

button {
  border: 0;
  border-radius: 9px;
  padding: 12px 17px;
  color: #101114;
  background: #d6e0ec;
  font: inherit;
  cursor: pointer;
}`,
  "script.js": `document.querySelector("#start")?.addEventListener("click", () => {
  document.querySelector("h1").textContent = "Let's build it.";
});`
};

const fileDetails = {
  "index.html": { language: "html", label: "HTML", icon: FileCode2 },
  "styles.css": { language: "css", label: "CSS", icon: Braces },
  "script.js": { language: "javascript", label: "JavaScript", icon: FileJson }
};

function readStoredFiles() {
  try {
    const saved = JSON.parse(localStorage.getItem("khluster.files") || "null");
    return saved && typeof saved === "object" ? { ...initialFiles, ...saved } : initialFiles;
  } catch {
    return initialFiles;
  }
}

function buildPreview(files) {
  let documentHtml = files["index.html"] || "";
  const styles = String(files["styles.css"] || "").replace(/<\/style/gi, "<\\/style");
  const script = String(files["script.js"] || "").replace(/<\/script/gi, "<\\/script");
  const styleTag = `<style>\n${styles}\n</style>`;
  const scriptTag = `<script>\n${script}\n</script>`;
  const policyTag = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; media-src data: blob:; connect-src 'none';">`;

  if (/<head[^>]*>/i.test(documentHtml)) {
    documentHtml = documentHtml.replace(/<head([^>]*)>/i, `<head$1>${policyTag}`);
  } else if (/<html[^>]*>/i.test(documentHtml)) {
    documentHtml = documentHtml.replace(/<html([^>]*)>/i, `<html$1><head>${policyTag}</head>`);
  } else {
    documentHtml = `<head>${policyTag}</head>\n${documentHtml}`;
  }

  if (/<\/head>/i.test(documentHtml)) {
    documentHtml = documentHtml.replace(/<\/head>/i, `${styleTag}\n</head>`);
  } else {
    documentHtml = `<head>${styleTag}</head>\n${documentHtml}`;
  }

  if (/<\/body>/i.test(documentHtml)) {
    documentHtml = documentHtml.replace(/<\/body>/i, `${scriptTag}\n</body>`);
  } else {
    documentHtml += scriptTag;
  }

  return documentHtml;
}

function projectSlug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28) || "my-project";
}

export default function App() {
  const [files, setFiles] = useState(readStoredFiles);
  const [activeFile, setActiveFile] = useState("index.html");
  const [projectName, setProjectName] = useState(() => {
    try {
      return localStorage.getItem("khluster.project") || "untitled-project";
    } catch {
      return "untitled-project";
    }
  });
  const [prompt, setPrompt] = useState("");
  const [isBuilding, setIsBuilding] = useState(false);
  const [notice, setNotice] = useState("Your workspace is saved in this browser.");
  const [noticeType, setNoticeType] = useState("neutral");
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [previewVersion, setPreviewVersion] = useState(0);
  const editorRef = useRef(null);
  const providerRegisteredRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem("khluster.files", JSON.stringify(files));
    } catch {
      setNotice("Browser storage is unavailable. Your current edits may not persist.");
      setNoticeType("error");
    }
  }, [files]);

  useEffect(() => {
    try {
      localStorage.setItem("khluster.project", projectName);
    } catch {
      return;
    }
  }, [projectName]);

  const previewDocument = useMemo(() => buildPreview(files), [files]);
  const activeDetails = fileDetails[activeFile];
  const activeCode = files[activeFile] || "";

  function handleEditorMount(editor, monaco) {
    editorRef.current = editor;
    monaco.editor.defineTheme("khluster-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "697383" },
        { token: "keyword", foreground: "c8a4f7" },
        { token: "string", foreground: "a6c98a" },
        { token: "number", foreground: "e5ad78" },
        { token: "tag", foreground: "e5a28c" },
        { token: "attribute.name", foreground: "d7bd89" }
      ],
      colors: {
        "editor.background": "#101216",
        "editor.foreground": "#d8dce4",
        "editorLineNumber.foreground": "#4e5663",
        "editorLineNumber.activeForeground": "#aab1bd",
        "editorCursor.foreground": "#d5a16f",
        "editor.selectionBackground": "#273342",
        "editor.lineHighlightBackground": "#151920",
        "editorIndentGuide.background1": "#252a33",
        "editorIndentGuide.activeBackground1": "#414957",
        "editorWidget.background": "#171b22",
        "editorSuggestWidget.background": "#171b22",
        "editorSuggestWidget.border": "#303641"
      }
    });
    monaco.editor.setTheme("khluster-dark");
    editor.updateOptions({
      automaticLayout: true,
      fontFamily: "JetBrains Mono, Cascadia Code, Consolas, monospace",
      fontSize: 13,
      lineHeight: 23,
      minimap: { enabled: false },
      padding: { top: 20, bottom: 24 },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      tabSize: 2,
      wordWrap: "on",
      inlineSuggest: { enabled: true, mode: "subword" },
      quickSuggestions: false,
      suggestOnTriggerCharacters: false,
      folding: true,
      renderLineHighlight: "line"
    });
    editor.onDidChangeCursorPosition(({ position }) => {
      setCursor({ line: position.lineNumber, column: position.column });
    });
    editor.addAction({
      id: "khluster.accept-ai-completion",
      label: "Accept AI completion",
      keybindings: [monaco.KeyCode.Tab],
      precondition: "inlineSuggestionVisible",
      run: (activeEditor) => activeEditor.trigger("khluster", "editor.action.inlineSuggest.commit", {})
    });

    if (!providerRegisteredRef.current) {
      providerRegisteredRef.current = true;

    monaco.languages.registerInlineCompletionsProvider(
      ["html", "css", "javascript"],
      {
        async provideInlineCompletions(model, position, context, token) {
          const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
          const prefix = model.getValue().slice(0, model.getOffsetAt(position)).slice(-8500);

          if (linePrefix.trim().length < 4 || prefix.trim().length < 16) {
            return { items: [] };
          }

          const ready = await new Promise((resolve) => {
            let subscription;
            const timer = setTimeout(() => {
              subscription?.dispose();
              resolve(true);
            }, 420);
            subscription = token.onCancellationRequested(() => {
              clearTimeout(timer);
              resolve(false);
            });
          });

          if (!ready || token.isCancellationRequested) {
            return { items: [] };
          }

          const controller = new AbortController();
          const subscription = token.onCancellationRequested(() => controller.abort());

          try {
            const response = await fetch("/api/ai", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({
                mode: "complete",
                language: model.getLanguageId(),
                code: prefix
              })
            });
            const result = await response.json();

            if (!response.ok || token.isCancellationRequested || !result.completion) {
              return { items: [] };
            }

            return {
              items: [
                {
                  insertText: result.completion,
                  range: new monaco.Range(
                    position.lineNumber,
                    position.column,
                    position.lineNumber,
                    position.column
                  )
                }
              ]
            };
          } catch {
            return { items: [] };
          } finally {
            subscription.dispose();
          }
        },
        freeInlineCompletions() {}
      }
    );
    }
  }

  function updateFile(value) {
    setFiles((current) => ({ ...current, [activeFile]: value }));
  }

  async function buildProject(event) {
    event?.preventDefault();
    const description = prompt.trim();

    if (!description || isBuilding) {
      return;
    }

    setPrompt("");
    setIsBuilding(true);
    setNotice("Turning your description into a project...");
    setNoticeType("working");
    setProjectName(projectSlug(description));

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "build", prompt: description })
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Project generation failed.");
      }

      setFiles({ ...initialFiles, ...result.files });
      setActiveFile("index.html");
      setCursor({ line: 1, column: 1 });
      setPreviewVersion((version) => version + 1);
      setNotice("Project generated. Edit the files or keep building.");
      setNoticeType("success");
      editorRef.current?.focus();
    } catch (error) {
      setNotice(error.message || "Could not generate the project.");
      setNoticeType("error");
    } finally {
      setIsBuilding(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="app-rail">
        <div className="rail-mark" aria-label="Khluster">
          <span>K</span>
          <i />
        </div>
        <div className="rail-divider" />
        <button className="rail-button active" title="Workspace" aria-label="Workspace">
          <Code2 size={18} />
        </button>
        <button className="rail-button" title="Preview" aria-label="Preview" onClick={() => setPreviewVersion((value) => value + 1)}>
          <Eye size={18} />
        </button>
        <div className="rail-spacer" />
        <div className="rail-status" title="Local workspace">
          <span />
        </div>
      </aside>

      <main className="main-column">
        <header className="topbar">
          <div className="brand-lockup">
            <div className="brand-name">KHLUSTER</div>
            <span className="brand-divider">/</span>
            <span className="brand-product">CODER</span>
          </div>

          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{projectName}</strong>
          </div>

          <div className="topbar-right">
            <span className="connection-indicator"><span /> GROQ CONNECTED</span>
            <div className="topbar-divider" />
            <div className="user-mark">M</div>
          </div>
        </header>

        <section className="prompt-area">
          <form className="prompt-box" onSubmit={buildProject}>
            <div className="prompt-icon"><WandSparkles size={17} /></div>
            <input
              aria-label="Describe what you are building"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  buildProject(event);
                }
              }}
              placeholder="Describe what you're building. Press Enter to generate..."
              maxLength={1600}
              disabled={isBuilding}
            />
            {prompt && (
              <button
                className="clear-prompt"
                type="button"
                aria-label="Clear prompt"
                onClick={() => setPrompt("")}
              >
                <X size={15} />
              </button>
            )}
            <button className="generate-button" type="submit" disabled={!prompt.trim() || isBuilding}>
              {isBuilding ? <LoaderCircle size={16} className="spin" /> : <ArrowUp size={17} />}
            </button>
          </form>
          <div className="prompt-meta">
            <span>ONE PROMPT. A WORKING STARTING POINT.</span>
            <span className={`notice ${noticeType}`}>
              {isBuilding && <LoaderCircle size={12} className="spin" />}
              {!isBuilding && noticeType === "success" && <Check size={12} />}
              {notice}
            </span>
          </div>
        </section>

        <section className="workspace">
          <aside className="file-panel">
            <div className="section-heading">
              <span>EXPLORER</span>
              <button type="button" title="Collapse explorer" aria-label="Collapse explorer" disabled>
                <PanelLeftClose size={15} />
              </button>
            </div>

            <div className="project-heading">
              <Folder size={15} />
              <span>{projectName}</span>
              <span className="file-count">03</span>
            </div>

            <div className="file-list">
              {Object.entries(fileDetails).map(([name, details]) => {
                const Icon = details.icon;
                return (
                  <button
                    type="button"
                    key={name}
                    className={`file-item ${activeFile === name ? "selected" : ""}`}
                    onClick={() => setActiveFile(name)}
                  >
                    <Icon size={15} />
                    <span>{name}</span>
                    {activeFile === name && <span className="file-active-dot" />}
                  </button>
                );
              })}
            </div>

            <div className="file-panel-bottom">
              <div className="storage-symbol"><Globe2 size={15} /></div>
              <div>
                <span>LOCAL WORKSPACE</span>
                <small>Changes saved in browser</small>
              </div>
            </div>
          </aside>

          <section className="editor-panel">
            <div className="editor-header">
              <div className="editor-tabs">
                {Object.keys(fileDetails).map((name) => {
                  const details = fileDetails[name];
                  const Icon = details.icon;
                  return (
                    <button
                      type="button"
                      key={name}
                      onClick={() => setActiveFile(name)}
                      className={`editor-tab ${activeFile === name ? "selected" : ""}`}
                    >
                      <Icon size={14} />
                      <span>{name}</span>
                      {activeFile === name && <i />}
                    </button>
                  );
                })}
              </div>
              <div className="editor-actions">
                <span className="editor-language">{activeDetails?.label || "CODE"}</span>
                <button
                  type="button"
                  title="Refresh preview"
                  aria-label="Refresh preview"
                  onClick={() => setPreviewVersion((value) => value + 1)}
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>

            <div className="editor-surface">
              <Editor
                height="100%"
                language={activeDetails?.language || "plaintext"}
                theme="khluster-dark"
                value={activeCode}
                onChange={(value) => updateFile(value ?? "")}
                onMount={handleEditorMount}
                loading={<div className="editor-loading"><LoaderCircle className="spin" size={18} /> Loading editor</div>}
                options={{
                  automaticLayout: true,
                  ariaLabel: `${activeFile} code editor`,
                  glyphMargin: false,
                  overviewRulerBorder: false,
                  lineNumbersMinChars: 3
                }}
              />
              {isBuilding && (
                <div className="building-indicator">
                  <LoaderCircle size={13} className="spin" />
                  Generating files
                </div>
              )}
            </div>

            <footer className="editor-status">
              <div className="status-left">
                <span><TerminalSquare size={13} /> {activeDetails?.label || "Code"}</span>
                <span>UTF-8</span>
                <span>Spaces: 2</span>
              </div>
              <div className="status-right">
                <span>Ln {cursor.line}, Col {cursor.column}</span>
                <span className="completion-status"><Sparkles size={12} /> GROQ PREDICT</span>
              </div>
            </footer>
          </section>

          <section className="preview-panel">
            <div className="preview-header">
              <div className="preview-title">
                <Eye size={15} />
                <span>PREVIEW</span>
                <span className="live-pill"><span /> LIVE</span>
              </div>
              <button
                type="button"
                className="run-button"
                onClick={() => setPreviewVersion((value) => value + 1)}
              >
                <Play size={12} fill="currentColor" />
                Run
              </button>
            </div>

            <div className="browser-bar">
              <div className="browser-dots"><i /><i /><i /></div>
              <div className="browser-address"><Gauge size={12} /> preview.local</div>
              <button type="button" title="Reload preview" aria-label="Reload preview" onClick={() => setPreviewVersion((value) => value + 1)}>
                <RefreshCw size={12} />
              </button>
            </div>

            <div className="preview-frame">
              <iframe
                key={previewVersion}
                title="Project preview"
                srcDoc={previewDocument}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="preview-footer">
              <span><span className="preview-dot" /> Isolated preview</span>
              <span>Updates as you edit</span>
            </div>
          </section>
        </section>

        <footer className="app-footer">
          <span><span className="footer-dot" /> READY</span>
          <span>{Object.keys(files).length} files</span>
          <span className="footer-right">Built for the browser <span>·</span> Powered by Groq</span>
        </footer>
      </main>
    </div>
  );
}
