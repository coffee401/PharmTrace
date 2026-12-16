import { L } from "@aihot/contracts/i18n";
import { defineWebModule } from "@aihot/web/modules";

function Library({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <path d="M4 3v18M8 3v18M12 6v15M15 4l5 17" />
    </svg>
  );
}

export default defineWebModule({
  name: "papers",
  sidebar: {
    section: L("文献", "Papers"),
    items: [{ to: "/papers", label: L("论文检索", "Literature search"), icon: Library }],
  },
  tools: [{ to: "/papers", label: L("论文检索", "Literature search"), icon: <Library /> }],
});
