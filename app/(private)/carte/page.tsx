import { redirect } from "next/navigation";

// fb-aree: solo un rinvio, le carte stanno in Collezione (24/12/2026).
export default function CartePage() {
  redirect("/oggi/collezione");
}
