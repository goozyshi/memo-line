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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-md p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#F7F6F2] dark:bg-[#121214] border border-black/[0.06] dark:border-white/[0.08] px-7 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-6 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="w-11" />
          <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-11 h-11 -mr-2.5 flex items-center justify-center text-[#767570] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] tracking-[0.22em] uppercase text-[#767570] dark:text-[#8E8D88]">
            CUSTOM CATEGORIES
          </p>
          <h3 className="font-serif text-2xl tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF]">
            自定义分类
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="分类名，如：姨妈、运动、咖啡"
            className="w-full min-h-[44px] bg-transparent border-b border-black/15 dark:border-white/15 py-2 text-[15px] text-[#111111] dark:text-[#F4F3EF] placeholder:text-[#8E8D88] outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
          />

          <div className="flex items-center gap-3">
            {CUSTOM_TYPE_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setColor(c.hex)}
                aria-label={c.name}
                className={`w-7 h-7 rounded-full transition ${
                  color === c.hex ? 'ring-2 ring-offset-2 ring-[#111111] dark:ring-[#F4F3EF] ring-offset-[#F7F6F2] dark:ring-offset-[#121214] scale-110' : ''
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          <label className="flex items-center justify-between py-2 cursor-pointer text-sm text-[#3A3A38] dark:text-[#C8C7C2]">
            <span>周期类记录（自动统计平均间隔天数）</span>
            <input
              type="checkbox"
              checked={isCycle}
              onChange={(e) => setIsCycle(e.target.checked)}
              className="w-4 h-4 accent-[#002FA7]"
            />
          </label>

          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="w-full min-h-[44px] rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-[#F7F6F2] dark:text-[#111111] text-xs tracking-[0.2em] uppercase font-medium hover:opacity-90 disabled:opacity-40 transition"
          >
            {saving ? '添加中...' : '添加分类'}
          </button>
        </form>

        {customTypes.length > 0 && (
          <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {customTypes.map((ct) => {
              const isEditingThis = editingId === ct.id;
              return (
                <div
                  key={ct.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="flex items-center gap-2.5 text-sm min-w-0 flex-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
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
                        className="flex-1 min-w-0 bg-transparent border-b border-black/25 dark:border-white/25 py-0.5 text-sm text-[#111111] dark:text-[#F4F3EF] outline-none"
                      />
                    ) : (
                      <span className="font-medium truncate text-[#111111] dark:text-[#F4F3EF]">{ct.name}</span>
                    )}
                    {ct.is_cycle && !isEditingThis && (
                      <span className="text-[10px] tracking-[0.12em] uppercase px-1.5 py-0.5 border border-black/10 dark:border-white/12 text-[#8E8D88] shrink-0">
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
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#002FA7] dark:text-[#4C7DFF] hover:opacity-80"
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
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#767570] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDelete(ct.id)}
                      aria-label={`删除 ${ct.name}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#ff3b30] hover:opacity-80 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
