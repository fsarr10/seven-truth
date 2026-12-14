'use server';

import { revalidatePath } from 'next/cache';
import { requireActionPermission } from '@/lib/auth/session';
import {
  addProjectDeliverable,
  createProject,
  createTask,
  setProjectDelivered,
  updateTaskStatus,
  upsertContentPost,
  type PostStatus,
  type TaskStatus,
} from '@/lib/projects';
import { parseDakarDateTime } from '@/lib/format';
import {
  ForbiddenError,
  UnauthorizedError,
  type ProjectDomain,
} from '@/lib/permissions';

export interface ProjectActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  statusCode?: number;
}

function handleErr(err: unknown): ProjectActionResult {
  if (err instanceof ForbiddenError) {
    return { ok: false, error: err.message, statusCode: 403 };
  }
  if (err instanceof UnauthorizedError) {
    return { ok: false, error: err.message, statusCode: 401 };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : 'Action refusée.',
  };
}

export async function createProjectAction(
  formData: FormData
): Promise<ProjectActionResult> {
  try {
    const domain = String(formData.get('domain') ?? '') as ProjectDomain;
    const { user, ip } = await requireActionPermission('create', {
      kind: 'projects',
      domain,
    });
    const budgetRaw = String(formData.get('budgetFcfa') ?? '').trim();

    await createProject({
      actor: user,
      input: {
        domain,
        title: String(formData.get('title') ?? '').trim(),
        description: String(formData.get('description') ?? '').trim() || null,
        dueDate: String(formData.get('dueDate') ?? '').trim() || null,
        budgetFcfa: budgetRaw !== '' ? Number(budgetRaw) : null,
      },
      ip,
    });

    revalidatePath('/projects');
    revalidatePath('/my');
    revalidatePath('/patron');
    return { ok: true, message: 'Projet créé.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function toggleProjectDeliveredAction(
  formData: FormData
): Promise<ProjectActionResult> {
  try {
    const { user, ip } = await requireActionPermission('update', 'projects');
    const projectId = String(formData.get('projectId') ?? '');
    const delivered = String(formData.get('delivered') ?? '') === 'true';

    await setProjectDelivered({
      actor: user,
      input: { projectId, delivered },
      ip,
    });

    revalidatePath('/projects');
    revalidatePath('/my');
    revalidatePath('/patron');
    return { ok: true, message: delivered ? 'Projet marqué livré.' : 'Projet rouvert.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function createTaskAction(
  formData: FormData
): Promise<ProjectActionResult> {
  try {
    const { user, ip } = await requireActionPermission('create', 'tasks');
    await createTask({
      actor: user,
      input: {
        projectId: String(formData.get('projectId') ?? ''),
        title: String(formData.get('title') ?? '').trim(),
        description: String(formData.get('description') ?? '').trim() || null,
        assigneeId: String(formData.get('assigneeId') ?? '').trim() || user.id,
        dueDate: String(formData.get('dueDate') ?? '').trim() || null,
        status: 'todo',
      },
      ip,
    });

    revalidatePath('/projects');
    revalidatePath('/my');
    return { ok: true, message: 'Tâche ajoutée.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function updateTaskStatusAction(
  formData: FormData
): Promise<ProjectActionResult> {
  try {
    const { user, ip } = await requireActionPermission('update', 'tasks');
    await updateTaskStatus({
      actor: user,
      input: {
        taskId: String(formData.get('taskId') ?? ''),
        status: String(formData.get('status') ?? 'todo') as TaskStatus,
      },
      ip,
    });

    revalidatePath('/projects');
    revalidatePath('/my');
    return { ok: true, message: 'Statut de la tâche mis à jour.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function addDeliverableAction(
  formData: FormData
): Promise<ProjectActionResult> {
  try {
    const { user, ip } = await requireActionPermission('create', 'deliverables');
    await addProjectDeliverable({
      actor: user,
      input: {
        projectId: String(formData.get('projectId') ?? ''),
        label: String(formData.get('label') ?? '').trim(),
        url: String(formData.get('url') ?? '').trim(),
      },
      ip,
    });

    revalidatePath('/projects');
    revalidatePath('/my');
    return { ok: true, message: 'Livrable ajouté.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function upsertContentPostAction(
  formData: FormData
): Promise<ProjectActionResult> {
  try {
    const id = String(formData.get('id') ?? '').trim() || undefined;
    const { user, ip } = await requireActionPermission(
      id ? 'update' : 'create',
      'content_posts'
    );

    const dateStr = String(formData.get('scheduledDate') ?? '').trim();
    const timeStr = String(formData.get('scheduledTime') ?? '18:00').trim() || '18:00';
    const scheduledAt = dateStr ? parseDakarDateTime(dateStr, timeStr) : null;

    await upsertContentPost({
      actor: user,
      input: {
        id,
        platform: String(formData.get('platform') ?? 'tiktok') as
          | 'tiktok'
          | 'youtube'
          | 'autre',
        title: String(formData.get('title') ?? '').trim(),
        notes: String(formData.get('notes') ?? '').trim() || null,
        scheduledAt,
        publishedUrl: String(formData.get('publishedUrl') ?? '').trim() || null,
        status: String(formData.get('status') ?? 'draft') as PostStatus,
      },
      ip,
    });

    revalidatePath('/content');
    revalidatePath('/my');
    return { ok: true, message: 'Publication enregistrée.' };
  } catch (err) {
    return handleErr(err);
  }
}
