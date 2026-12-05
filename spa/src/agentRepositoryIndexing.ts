/** The backend owns the quality gate. Old or incomplete responses fail closed. */
export function repositoryIndexingDescription(repository?: { indexable?: unknown; originalDescription?: unknown }): string {
  return repository?.indexable === true && typeof repository.originalDescription === "string"
    ? repository.originalDescription.trim()
    : "";
}

/** Detail canonicals have no query parameters, including language variants. */
export function repositoryDetailRobots(search: string, repository?: { indexable?: unknown; originalDescription?: unknown }): string {
  return !search && repositoryIndexingDescription(repository) ? "index,follow" : "noindex";
}
