"use client";

import { markResourceConsumed } from "@/app/actions";
import { CheckIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";

export const ResourceConsumedButton = ({
  resourceId,
}: {
  resourceId: number;
}) => {
  const router = useRouter();
  const handleConsumedClick = async (id: number) => {
    await markResourceConsumed(id);
    router.refresh();
  };
  return (
    <button
      onClick={() => handleConsumedClick(resourceId)}
      className="flex flex-row items-center gap-1 text-teal-400"
    >
      <CheckIcon className="w-4 h-4" />
      Consumed
    </button>
  );
};
