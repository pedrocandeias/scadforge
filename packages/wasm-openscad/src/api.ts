import type { WorkerRequest, WorkerResponse, Mesh, Diagnostic, OpenSCADAst } from '@openscad-studio/ui';

export type { WorkerRequest, WorkerResponse };

export interface RenderOutput {
  mesh: Mesh;
  log: string;
}

export interface ParseOutput {
  ast: OpenSCADAst | null;
  diagnostics: Diagnostic[];
}

export interface OpenSCADWorkerClient {
  render(source: string): Promise<RenderOutput>;
  parse(source: string): Promise<ParseOutput>;
  dispose(): void;
}
