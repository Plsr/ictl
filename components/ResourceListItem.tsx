import { Database } from "@/types/supabase";
import { PencilIcon, TrashIcon } from "@heroicons/react/24/outline";
import { format } from "date-fns";
import { ResourceConsumedButton } from "./ResourceConsumedButton";

type Resource = Database["public"]["Tables"]["resource"]["Row"];

type Props = {
  resource: Resource;
};

export const ResourceListItem = ({ resource }: Props) => {
  return (
    <div className="py-4">
      <div>
        <p className="text-slate-500">
          {format(new Date(resource.created_at), "do MMM, yyyy")}
        </p>
        <a
          className="text-lg font-bold break-words"
          target="_blank"
          href={resource.link}
        >
          {resource.title}
        </a>
      </div>
      {resource.notes && (
        <div className="mt-2">
          <span className="uppercase font-bold text-sm text-neutral-400">
            Notes
          </span>
          <p>{resource.notes}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-3 mt-4">
        <ResourceConsumedButton resourceId={resource.id} />{" "}
        <span className="text-neutral-700">/</span>
        <span className="flex flex-row items-center gap-1 text-blue-500">
          <PencilIcon className="w-4 h-4" />
          Edit
        </span>
        <span className="text-neutral-700">/</span>
        <span className="flex flex-row items-center gap-1  text-rose-500">
          <TrashIcon className="w-4 h-4" /> Delete
        </span>
      </div>
    </div>
  );
};
