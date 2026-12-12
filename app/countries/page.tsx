import { redirect } from "next/navigation";

/* The country table lives on the home page. This keeps old links working. */
export default function Page() {
  redirect("/#live");
}
