import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-24 text-center">
      <p className="font-mono text-[12px] text-muted-foreground">404</p>
      <h1 className="mt-2 text-lg font-semibold">Страница не найдена</h1>
      <p className="mt-1 text-[13px] text-muted-foreground">Такого раздела или агента нет.</p>
      <Button asChild variant="outline" size="sm" className="mt-5">
        <Link href="/">На главную</Link>
      </Button>
    </div>
  );
}
