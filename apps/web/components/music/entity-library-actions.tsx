"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bookmark } from "@/components/ui/icons";
import {
  type EntityLibraryState,
  getNextEntityLibraryState,
} from "@/lib/library/entity-library";
import { toastActionError, toastActionSuccess, toastAuthRequired } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import {
  entityLibraryKeys,
  mutateEntityLibraryItem,
  setEntityLibraryState,
  type EntityLibraryMutationEntity,
} from "@/queries/entity-library";

type EntityLibraryActionsProps = {
  entity: EntityLibraryMutationEntity;
  initialState: EntityLibraryState;
  isAuthenticated: boolean;
  className?: string;
};

export default function EntityLibraryActions({
  entity,
  initialState,
  isAuthenticated,
  className,
}: EntityLibraryActionsProps) {
  const queryClient = useQueryClient();
  const stateKey = entity.id ? entityLibraryKeys.state(entity.id) : null;
  const [localState, setLocalState] = useState(initialState);
  const mutation = useMutation({
    mutationFn: mutateEntityLibraryItem,
    onSuccess: (result) => {
      setLocalState((current) =>
        getNextEntityLibraryState(current, result.itemType, result.active),
      );
      setEntityLibraryState(queryClient, result.entityId, result.itemType, result.active);
      toastActionSuccess(result.active ? "Added to library" : "Removed from library");
    },
    onError: (error, variables) => {
      setLocalState((current) =>
        getNextEntityLibraryState(current, variables.itemType, !variables.active),
      );
      setEntityLibraryState(queryClient, entity.id, variables.itemType, !variables.active);
      toastActionError(error, "We could not update your library right now.");
    },
  });

  const renderedState = useMemo(() => {
    if (!stateKey) {
      return localState;
    }

    return queryClient.getQueryData<EntityLibraryState>(stateKey) ?? localState;
  }, [localState, queryClient, stateKey]);

  function handleToggle() {
    if (!isAuthenticated) {
      toastAuthRequired("library");
      return;
    }

    const itemType = "library" as const;
    const active = !renderedState.library;
    setLocalState((current) => getNextEntityLibraryState(current, itemType, active));
    setEntityLibraryState(queryClient, entity.id, itemType, active);
    mutation.mutate({
      entity,
      itemType,
      active,
      source: "track:hero",
    });
  }

  const label = renderedState.library ? "Remove from library" : "Add to library";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      disabled={mutation.isPending}
      aria-label={label}
      title={label}
      className={className}
    >
      <Bookmark className={renderedState.library ? "size-4 fill-current" : "size-4"} aria-hidden="true" />
    </Button>
  );
}
