import { useEffect } from 'react';
import { useEditor } from '../store/editorStore';
import { TOOLS } from '../tools/drawTool';
import type { Tool } from '../tools/drawTool';

type ShortcutActions = {
  save: () => void;
  open: () => void;
  export: () => void;
  chooseTool: (tool: Tool) => void;
};

const toolKeys = new Map<string, Tool>(TOOLS.map(([id, , key]) => [key.toLowerCase(), id]));
const arrowDirections: Record<string, { x: number; y: number }> = {
  arrowleft: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 },
  arrowup: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 },
};

export function useEditorShortcuts({ save, open, export: exportFile, chooseTool }: ShortcutActions) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || document.querySelector('dialog[open]')) return;

      const key = event.key.toLowerCase();
      const modifier = event.ctrlKey || event.metaKey;

      // 文件快捷键在属性输入框中也可用，其余编辑键交给输入框自身处理。
      if (modifier && (key === 's' || key === 'o' || key === 'e')) {
        event.preventDefault();
        if (key === 's') save();
        if (key === 'o') open();
        if (key === 'e') exportFile();
        return;
      }
      if (event.target instanceof HTMLElement
        && (event.target.isContentEditable || event.target.closest('input, select, textarea'))) return;

      const editor = useEditor.getState();
      if (modifier) {
        if (event.altKey && (key === 'c' || key === 'v')) {
          event.preventDefault();
          if (key === 'c') editor.copyAppearance();
          else editor.pasteAppearance();
          return;
        }

        const commands: Record<string, () => void> = {
          z: () => editor.travel(event.shiftKey ? 'redo' : 'undo'),
          y: () => editor.travel('redo'),
          c: editor.copy,
          v: () => editor.paste(),
          d: () => editor.paste(true),
          g: () => editor.group(event.shiftKey),
          a: editor.selectAll,
        };
        const command = commands[key];
        if (command) {
          event.preventDefault();
          command();
        }
        return;
      }

      if (key === 'escape') {
        editor.setSelection([]);
        return;
      }
      if (key === 'delete' || key === 'backspace') {
        event.preventDefault();
        editor.removeSelection();
        return;
      }

      const direction = arrowDirections[key];
      if (direction && editor.selection.length) {
        event.preventDefault();
        const distance = event.shiftKey ? 10 : 1;
        editor.nudgeSelection(direction.x * distance, direction.y * distance);
        return;
      }
      const tool = toolKeys.get(key);
      if (tool) chooseTool(tool);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [save, open, exportFile, chooseTool]);
}
