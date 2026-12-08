'use client';

import { useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { CUSTOM_TYPE_COLORS, type CustomType } from '@/lib/types';

interface CustomTypeModalProps {
  open: boolean;
  customTypes: CustomType[];
  onClose: () => void;
  onCreate: (payload: { name: string; color: string; is_cycle: boolean }) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function CustomTypeModal({
  open,
  customTypes,
  onClose,
  onCreate,
  onRename,
  onDelete,
}: CustomTypeModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(CUSTOM_TYPE_COLORS[0].hex);
  const [isCycle, setIsCycle] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreate({ name: name.trim(), color, is_cycle: isCycle });
      setName('');
      setIsCycle(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 p-5 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-semibold tracking-tight">自定义分类</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[#6e6e73] dark:text-[#98989d] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="分类名，如：姨妈、运动、咖啡"
            className="w-full min-h-[44px] rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] px-3.5 text-[15px] outline-none focus:ring-2 focus:ring-[#0071e3]/35"
          />

          <div className="flex items-center gap-2.5">
            {CUSTOM_TYPE_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setColor(c.hex)}
                aria-label={c.name}
                className={`w-8 h-8 rounded-full transition ${
                  color === c.hex ? 'ring-2 ring-offset-2 ring-[#1d1d1f] dark:ring-white dark:ring-offset-[#1c1c1e] scale-110' : ''
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          <label className="flex items-center justify-between py-1 cursor-pointer text-sm">
            <span>周期类记录（自动统计平均间隔天数）</span>
            <input
              type="checkbox"
              checked={isCycle}
              onChange={(e) => setIsCycle(e.target.checked)}
              className="w-4 h-4 accent-[#0071e3]"
            />
          </label>

          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="w-full min-h-[44px] rounded-full bg-[#0071e3] dark:bg-[#0a84ff] text-white text-[15px] font-medium hover:opacity-90 disabled:opacity-50"
          >
            {saving ? '添加中...' : '添加分类'}
          </button>
        </form>

        {customTypes.length > 0 && (
          <div className="pt-3 border-t border-black/6 dark:border-white/10 space-y-2">
            {customTypes.map((ct) => {
              const isEditingThis = editingId === ct.id;
              return (
                <div
                  key={ct.id}
                  className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e]"
                >
                  <div className="flex items-center gap-2.5 text-sm min-w-0 flex-1">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: ct.color }}
                    />
                    {isEditingThis ? (
                      <input
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === 'Enter' && editingName.trim()) {
                            await onRename(ct.id, editingName.trim());
                            setEditingId(null);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                        className="flex-1 min-w-0 bg-white dark:bg-[#1c1c1e] rounded px-2 py-0.5 text-sm outline-none"
                      />
                    ) : (
                      <span className="font-medium truncate">{ct.name}</span>
                    )}
                    {ct.is_cycle && !isEditingThis && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[#6e6e73] dark:text-[#aeaeb2] shrink-0">
                        周期
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {isEditingThis ? (
                      <button
                        type="button"
                        onClick={async () => {
                          if (editingName.trim()) {
                            await onRename(ct.id, editingName.trim());
                          }
                          setEditingId(null);
                        }}
                        aria-label="保存名称"
                        className="p-2 text-[#0071e3] hover:opacity-80"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(ct.id);
                          setEditingName(ct.name);
                        }}
                        aria-label={`重命名 ${ct.name}`}
                        className="p-2 text-[#6e6e73] hover:text-[#1d1d1f] dark:hover:text-white"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDelete(ct.id)}
                      aria-label={`删除 ${ct.name}`}
                      className="p-2 text-[#ff3b30] hover:opacity-80"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
