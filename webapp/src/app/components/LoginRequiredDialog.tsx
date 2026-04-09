import { ConfirmDialog } from "./ConfirmDialog";

interface LoginRequiredDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  feature?: string;
  description?: string;
}

export function LoginRequiredDialog({
  open,
  onOpenChange,
  onConfirm,
  feature = "继续此操作",
  description,
}: LoginRequiredDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="需要先登录"
      description={
        description ||
        `${feature}需要登录后使用。\n登录后可以同步你的作品、互动记录和账号状态。`
      }
      confirmLabel="去登录"
      cancelLabel="稍后再说"
      onConfirm={onConfirm}
    />
  );
}
