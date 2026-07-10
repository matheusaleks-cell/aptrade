import { StatusBadge } from "@/components/StatusBadge";
import { IMPORT_LOT_STATUS_ORDER, IMPORT_LOT_STATUS_LABELS, getImportLotProgress } from "@/lib/import-lot-status";
import { Package } from "lucide-react";

interface CargoLot {
  id: string;
  batchCode: string;
  status: string;
  quantityItems: number;
  countryOrigin?: string | null;
  expectedArrivalDate?: Date | string | null;
}

export function CargoPipeline({ lots }: { lots: CargoLot[] }) {
  if (lots.length === 0) {
    return (
      <p className="text-sm text-gray-400 dark:text-slate-500">
        Nenhum lote de carga registrado para esta operação ainda.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {lots.map((lot) => {
        const progress = getImportLotProgress(lot.status);
        return (
          <div
            key={lot.id}
            className="p-4 rounded-xl border border-gray-100 dark:border-white/[0.06] bg-gray-50 dark:bg-white/[0.02]"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Package size={14} className="text-gray-400 dark:text-slate-500" />
                <span className="text-sm font-semibold text-gray-800 dark:text-slate-200">
                  {lot.batchCode}
                </span>
              </div>
              <StatusBadge status={lot.status} />
            </div>

            <div className="flex items-center gap-1 mt-3">
              {IMPORT_LOT_STATUS_ORDER.map((step, i) => {
                const stepIndex = IMPORT_LOT_STATUS_ORDER.indexOf(
                  lot.status as (typeof IMPORT_LOT_STATUS_ORDER)[number]
                );
                const reached = stepIndex >= i;
                return (
                  <div key={step} className="flex-1 flex items-center gap-1">
                    <div
                      className={`h-1.5 flex-1 rounded-full ${
                        reached ? "bg-emerald-500" : "bg-gray-200 dark:bg-white/[0.06]"
                      }`}
                      title={IMPORT_LOT_STATUS_LABELS[step]}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between mt-1.5 text-[10px] text-gray-400 dark:text-slate-500">
              <span>{IMPORT_LOT_STATUS_LABELS[IMPORT_LOT_STATUS_ORDER[0]]}</span>
              <span>{progress}%</span>
              <span>{IMPORT_LOT_STATUS_LABELS[IMPORT_LOT_STATUS_ORDER[IMPORT_LOT_STATUS_ORDER.length - 1]]}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
