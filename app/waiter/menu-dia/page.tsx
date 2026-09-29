"use client";

import AdminDailyMenu from "@/components/admin/sections/DailyMenuSection";

export default function WaiterDailyMenuPage() {
  return (
    <div className="w-full px-3 sm:px-5 lg:px-8 py-3.5 sm:py-5">
      <AdminDailyMenu readOnly={true} />
    </div>
  );
}
