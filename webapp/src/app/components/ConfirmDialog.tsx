import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "default" | "destructive";
  isLoading?: boolean;
  onCancel?: () => void;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "确认",
  cancelLabel = "取消",
  confirmVariant = "default",
  isLoading = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-3xl border-slate-200 px-6 py-5 shadow-[0_24px_60px_rgba(15,23,42,0.22)]">
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="text-base font-semibold text-slate-950">
            {title}
          </AlertDialogTitle>
          {description ? (
            <AlertDialogDescription className="whitespace-pre-line text-sm leading-6 text-slate-600">
              {description}
            </AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2 gap-3 sm:justify-end">
          <AlertDialogCancel
            disabled={isLoading}
            onClick={() => {
              onCancel?.();
            }}
            className="h-11 rounded-2xl border-slate-200 text-slate-700"
          >
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={isLoading}
            onClick={(event) => {
              event.preventDefault();
              void onConfirm();
            }}
            className={[
              "h-11 rounded-2xl px-5 text-white",
              confirmVariant === "destructive"
                ? "bg-red-600 hover:bg-red-700 focus-visible:ring-red-200"
                : "bg-slate-950 hover:bg-slate-800 focus-visible:ring-slate-200",
            ].join(" ")}
          >
            {isLoading ? "处理中..." : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
