import React, { useState } from 'react';
import { AlertTriangle, Minus, Plus, Wrench } from 'lucide-react';
import { createSchoolRecord, updateSchoolRecord } from '../../lib/firestoreApi';
import { InventoryItem, MaintenanceTicket, SchoolAsset } from '../../types/expansion';
import { School, UserProfile, formatBRL } from '../../types/pear';
import { EmptyState, FieldLabel, Modal, SectionHeader, StatusText, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface InventoryAssetsViewProps {
  school: School;
  profile: UserProfile;
  items: InventoryItem[];
  assets: SchoolAsset[];
  tickets: MaintenanceTicket[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const InventoryAssetsView: React.FC<InventoryAssetsViewProps> = ({
  school,
  profile,
  items,
  assets,
  tickets,
  onRefresh,
  onToast,
}) => {
  const [sub, setSub] = useState<'inventory' | 'assets' | 'maintenance'>('inventory');
  const [modal, setModal] = useState<null | 'item' | 'asset' | 'ticket'>(null);

  const [itemForm, setItemForm] = useState({ name: '', category: 'Fardamento / Uniforme' as InventoryItem['category'], quantity: 10, minStock: 5, unitPrice: 0, size: '' });
  const [assetForm, setAssetForm] = useState({ assetCode: '', name: '', category: 'Projetor' as SchoolAsset['category'], location: '', condition: 'Bom' as SchoolAsset['condition'] });
  const [tkForm, setTkForm] = useState({ title: '', location: '', priority: 'Média' as MaintenanceTicket['priority'], description: '' });

  const adjustStock = async (item: InventoryItem, delta: number) => {
    const nextQty = Math.max(0, item.quantity + delta);
    await updateSchoolRecord(school.id, 'inventory_items', item.id, { quantity: nextQty });
    onToast(`Estoque de ${item.name}: ${nextQty} un.`);
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Suprimentos, Estoque, Patrimônio e Manutenção"
        subtitle="Almoxarifado, livros didáticos, fardamento/uniformes, inventário de equipamentos e chamados prediais."
        actions={
          <button onClick={() => setModal(sub === 'inventory' ? 'item' : sub === 'assets' ? 'asset' : 'ticket')} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            {sub === 'inventory' ? 'Novo item' : sub === 'assets' ? 'Novo bem' : 'Abrir chamado'}
          </button>
        }
      />

      <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        <button onClick={() => setSub('inventory')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === 'inventory' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Almoxarifado & Uniformes ({items.length})
        </button>
        <button onClick={() => setSub('assets')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === 'assets' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Patrimônio ({assets.length})
        </button>
        <button onClick={() => setSub('maintenance')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === 'maintenance' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Manutenção Predial ({tickets.length})
        </button>
      </div>

      {sub === 'inventory' ? (
        items.length === 0 ? (
          <EmptyState title="Estoque vazio" description="Cadastre materiais de escritório, limpeza, livros didáticos e uniformes." actionLabel="Cadastrar item" onAction={() => setModal('item')} />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3">Item</th>
                    <th className="text-left px-4 py-3">Categoria</th>
                    <th className="text-right px-4 py-3">Valor Unit.</th>
                    <th className="text-center px-4 py-3">Quantidade</th>
                    <th className="text-right px-5 py-3">Entrada / Saída</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((it) => {
                    const low = it.quantity <= it.minStock;
                    return (
                      <tr key={it.id}>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-900 dark:text-white">{it.name}{it.size ? ` (${it.size})` : ''}</p>
                          {low ? <p className="text-[11px] text-amber-700 dark:text-amber-400 inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Estoque baixo (mín.: {it.minStock})</p> : null}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{it.category}</td>
                        <td className="px-4 py-3 text-xs font-mono text-right">{it.unitPrice > 0 ? formatBRL(it.unitPrice) : '—'}</td>
                        <td className="px-4 py-3 text-center font-mono font-bold">{it.quantity}</td>
                        <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                          <button onClick={() => adjustStock(it, -1)} className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Saída"><Minus className="w-3 h-3" /></button>
                          <button onClick={() => adjustStock(it, 1)} className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Entrada"><Plus className="w-3 h-3" /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}

      {sub === 'assets' ? (
        assets.length === 0 ? (
          <EmptyState title="Nenhum bem tombado" description="Controle projetores, computadores, laboratórios e mobiliário." actionLabel="Cadastrar bem" onAction={() => setModal('asset')} />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Tombo</th>
                  <th className="text-left px-4 py-3">Equipamento / Bem</th>
                  <th className="text-left px-4 py-3">Categoria</th>
                  <th className="text-left px-4 py-3">Localização</th>
                  <th className="text-left px-5 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 font-mono text-xs">{a.assetCode}</td>
                    <td className="px-4 py-3 font-semibold">{a.name}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{a.category}</td>
                    <td className="px-4 py-3 text-xs">{a.location}</td>
                    <td className="px-5 py-3"><StatusText status={a.condition} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {sub === 'maintenance' ? (
        tickets.length === 0 ? (
          <EmptyState title="Nenhum chamado de manutenção" description="Abra solicitações internas para reparos elétricos, hidráulicos, TI ou prediais." actionLabel="Abrir chamado" onAction={() => setModal('ticket')} />
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5"><Wrench className="w-3.5 h-3.5" /> {t.location} · Prioridade: {t.priority} · Por {t.reportedBy}</p>
                  <h3 className="font-bold text-slate-900 dark:text-white mt-0.5">{t.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{t.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusText status={t.status} />
                  {t.status !== 'Concluído' ? (
                    <button
                      onClick={async () => {
                        await updateSchoolRecord(school.id, 'maintenance_tickets', t.id, { status: t.status === 'Aberto' ? 'Em execução' : 'Concluído' });
                        onToast('Chamado atualizado.');
                        onRefresh();
                      }}
                      className={btnSecondary}
                    >
                      {t.status === 'Aberto' ? 'Iniciar' : 'Concluir'}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      <Modal open={modal === 'item'} onClose={() => setModal(null)} title="Cadastrar Item no Almoxarifado / Uniformes">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'inventory_items', { ...itemForm, quantity: Number(itemForm.quantity), minStock: Number(itemForm.minStock), unitPrice: Number(itemForm.unitPrice) }); setModal(null); onToast('Item cadastrado.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Nome do item" required><input className={inputCls} value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Categoria">
              <select className={inputCls} value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value as InventoryItem['category'] })}>
                <option>Fardamento / Uniforme</option><option>Escritório</option><option>Limpeza</option><option>Livros Didáticos</option><option>Outros</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Tamanho (opcional)"><input className={inputCls} placeholder="Ex.: M, 10, 12" value={itemForm.size} onChange={(e) => setItemForm({ ...itemForm, size: e.target.value })} /></FieldLabel>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FieldLabel label="Qtd. inicial"><input type="number" className={inputCls} value={itemForm.quantity} onChange={(e) => setItemForm({ ...itemForm, quantity: Number(e.target.value) })} /></FieldLabel>
            <FieldLabel label="Estoque mín."><input type="number" className={inputCls} value={itemForm.minStock} onChange={(e) => setItemForm({ ...itemForm, minStock: Number(e.target.value) })} /></FieldLabel>
            <FieldLabel label="Valor (R$)"><input type="number" step="0.01" className={inputCls} value={itemForm.unitPrice} onChange={(e) => setItemForm({ ...itemForm, unitPrice: Number(e.target.value) })} /></FieldLabel>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>

      <Modal open={modal === 'asset'} onClose={() => setModal(null)} title="Tombamento de Patrimônio">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'assets', assetForm); setModal(null); onToast('Bem cadastrado no patrimônio.'); onRefresh(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Código / Tombo" required><input className={inputCls} placeholder="PAT-001" value={assetForm.assetCode} onChange={(e) => setAssetForm({ ...assetForm, assetCode: e.target.value })} required /></FieldLabel>
            <FieldLabel label="Categoria">
              <select className={inputCls} value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value as SchoolAsset['category'] })}>
                <option>Projetor</option><option>Computador / TI</option><option>Mobiliário</option><option>Laboratório</option><option>Climatização</option><option>Outros</option>
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="Descrição do equipamento" required><input className={inputCls} value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Localização"><input className={inputCls} placeholder="Sala 104" value={assetForm.location} onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })} /></FieldLabel>
            <FieldLabel label="Estado">
              <select className={inputCls} value={assetForm.condition} onChange={(e) => setAssetForm({ ...assetForm, condition: e.target.value as SchoolAsset['condition'] })}>
                <option>Bom</option><option>Em manutenção</option><option>Inservível</option>
              </select>
            </FieldLabel>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>

      <Modal open={modal === 'ticket'} onClose={() => setModal(null)} title="Abrir Chamado de Manutenção Predial">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'maintenance_tickets', { ...tkForm, reportedBy: profile.displayName || 'Equipe', status: 'Aberto' }); setModal(null); onToast('Chamado de manutenção aberto.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Título" required><input className={inputCls} value={tkForm.title} onChange={(e) => setTkForm({ ...tkForm, title: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Local / Sala" required><input className={inputCls} value={tkForm.location} onChange={(e) => setTkForm({ ...tkForm, location: e.target.value })} required /></FieldLabel>
            <FieldLabel label="Prioridade">
              <select className={inputCls} value={tkForm.priority} onChange={(e) => setTkForm({ ...tkForm, priority: e.target.value as MaintenanceTicket['priority'] })}>
                <option>Baixa</option><option>Média</option><option>Alta</option><option>Urgente</option>
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="Descrição" required><textarea rows={3} className={inputCls} value={tkForm.description} onChange={(e) => setTkForm({ ...tkForm, description: e.target.value })} required /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Abrir chamado</button></div>
        </form>
      </Modal>
    </div>
  );
};
