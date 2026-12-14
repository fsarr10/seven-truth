'use client';

import React from 'react';
import { ActionForm } from '@/components/ActionForm';
import {
  addDeliverableAction,
  createProjectAction,
  createTaskAction,
  toggleProjectDeliveredAction,
  updateTaskStatusAction,
} from '@/app/actions/project-actions';
import {
  DOMAIN_LABELS,
  PROJECT_DOMAINS,
  type ProjectDomain,
} from '@/lib/permissions';
import {
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  type TaskStatus,
} from '@/lib/constants';

export function CreateProjectFormClient({
  allowedDomains,
  showBudget,
}: {
  allowedDomains: ProjectDomain[];
  showBudget: boolean;
}) {
  return (
    <ActionForm action={createProjectAction} className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="proj-domain" className="st-label">
            Domaine
          </label>
          <select id="proj-domain" name="domain" className="st-select" required>
            {allowedDomains.map((d) => (
              <option key={d} value={d}>
                {DOMAIN_LABELS[d]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="proj-due" className="st-label">
            Échéance
          </label>
          <input id="proj-due" name="dueDate" type="date" className="st-input" />
        </div>
      </div>

      <div>
        <label htmlFor="proj-title" className="st-label">
          Titre du projet
        </label>
        <input
          id="proj-title"
          name="title"
          type="text"
          required
          placeholder="Ex: Campagne TikTok Lancement EP Thiès"
          className="st-input"
        />
      </div>

      <div>
        <label htmlFor="proj-desc" className="st-label">
          Description / Brief
        </label>
        <input
          id="proj-desc"
          name="description"
          type="text"
          placeholder="Objectifs et livrables attendus"
          className="st-input"
        />
      </div>

      {showBudget && (
        <div>
          <label htmlFor="proj-budget" className="st-label">
            Budget interne indicatif (FCFA, opt.)
          </label>
          <input
            id="proj-budget"
            name="budgetFcfa"
            type="number"
            min={0}
            className="st-input font-mono-num"
          />
        </div>
      )}

      <button type="submit" className="st-btn-primary w-full">
        Créer le projet
      </button>
    </ActionForm>
  );
}

export function TaskStatusSelectorClient({
  taskId,
  currentStatus,
  canEdit,
}: {
  taskId: string;
  currentStatus: TaskStatus;
  canEdit: boolean;
}) {
  if (!canEdit) {
    return (
      <span className="st-badge">{TASK_STATUS_LABELS[currentStatus]}</span>
    );
  }

  return (
    <ActionForm
      action={updateTaskStatusAction}
      resetOnSuccess={false}
      className="flex items-center gap-1.5"
    >
      <input type="hidden" name="taskId" value={taskId} />
      <select
        name="status"
        defaultValue={currentStatus}
        aria-label="Statut de la tâche"
        className="st-select text-xs py-1 w-32"
      >
        {TASK_STATUSES.map((st) => (
          <option key={st} value={st}>
            {TASK_STATUS_LABELS[st]}
          </option>
        ))}
      </select>
      <button type="submit" className="st-btn-secondary text-xs py-1 px-2">
        OK
      </button>
    </ActionForm>
  );
}

export function ProjectInlineActionsClient({
  projectId,
  isDelivered,
  canEdit,
}: {
  projectId: string;
  isDelivered: boolean;
  canEdit: boolean;
}) {
  if (!canEdit) return null;

  return (
    <div className="mt-4 pt-3 border-t space-y-3" style={{ borderColor: 'var(--color-border)' }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ActionForm action={toggleProjectDeliveredAction} resetOnSuccess={false}>
          <input type="hidden" name="projectId" value={projectId} />
          <input
            type="hidden"
            name="delivered"
            value={isDelivered ? 'false' : 'true'}
          />
          <button
            type="submit"
            className={
              isDelivered
                ? 'st-btn-secondary text-xs py-1 px-2.5'
                : 'st-btn-primary text-xs py-1 px-2.5'
            }
          >
            {isDelivered ? 'Rouvrir le projet' : 'Marquer le projet livré'}
          </button>
        </ActionForm>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <ActionForm
          action={createTaskAction}
          className="flex items-end gap-2"
        >
          <input type="hidden" name="projectId" value={projectId} />
          <div className="flex-1">
            <label className="st-label">Nouvelle tâche</label>
            <input
              name="title"
              type="text"
              required
              placeholder="Titre de la tâche"
              className="st-input text-xs"
            />
          </div>
          <div className="w-32">
            <label className="st-label">Échéance</label>
            <input name="dueDate" type="date" className="st-input text-xs" />
          </div>
          <button type="submit" className="st-btn-secondary text-xs whitespace-nowrap">
            + Tâche
          </button>
        </ActionForm>

        <ActionForm
          action={addDeliverableAction}
          className="flex items-end gap-2"
        >
          <input type="hidden" name="projectId" value={projectId} />
          <div className="w-36">
            <label className="st-label">Livrable</label>
            <input
              name="label"
              type="text"
              required
              placeholder="Master V2 / Export"
              className="st-input text-xs"
            />
          </div>
          <div className="flex-1">
            <label className="st-label">Lien ou URL</label>
            <input
              name="url"
              type="text"
              required
              placeholder="https://..."
              className="st-input text-xs"
            />
          </div>
          <button type="submit" className="st-btn-secondary text-xs whitespace-nowrap">
            + Livrable
          </button>
        </ActionForm>
      </div>
    </div>
  );
}
