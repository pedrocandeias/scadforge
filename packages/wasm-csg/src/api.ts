import type { CSGRequest, CSGResponse, BooleanOperation, Mesh } from '@openscad-studio/ui';

export type { CSGRequest, CSGResponse };

export interface CSGWorkerClient {
  boolean(operation: BooleanOperation, meshA: Mesh, meshB: Mesh): Promise<Mesh>;
  dispose(): void;
}
