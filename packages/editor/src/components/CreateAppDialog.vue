<script setup lang="ts">
import { CircleAlert, Info } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useGithubApp, type AppRequest } from '../composables/useGithubApp.ts'
import { isValidRepositoryName, suggestRepositoryName } from '../editing/githubApp.ts'

/**
 * Where an owner turns the open file into an app and pushes it to a new GitHub repository: the
 * framework, the repository's name and whether it is private, and a token when the account has
 * none yet.
 */
const props = defineProps<{ fileId: string; fileName: string }>()
const emit = defineEmits<{ accessRefused: [] }>()
const open = defineModel<boolean>('open', { required: true })

const app = useGithubApp(() => emit('accessRefused'))
const { hasToken, isBusy, error, created } = app

const FRAMEWORKS: { value: AppRequest['framework']; label: string }[] = [
  { value: 'vue', label: 'Vue 3' },
  { value: 'react', label: 'React' },
  { value: 'js', label: 'Plain JS' }
]

const framework = ref<AppRequest['framework']>('vue')
const repositoryName = ref('')
const visibility = ref<'private' | 'public'>('private')
const token = ref('')

const isNameValid = computed(() => isValidRepositoryName(repositoryName.value))
const canCreate = computed(
  () => !isBusy.value && isNameValid.value && (hasToken.value || token.value.trim() !== '')
)

watch(open, (isOpen) => {
  if (!isOpen) return
  repositoryName.value = suggestRepositoryName(props.fileName)
  token.value = ''
  void app.load()
})

const setFramework = (value: string | number): void => {
  const match = FRAMEWORKS.find((option) => option.value === value)
  if (match) framework.value = match.value
}

const create = async (): Promise<void> => {
  if (!hasToken.value && !(await app.saveToken(token.value.trim()))) return
  await app.create(props.fileId, {
    framework: framework.value,
    repositoryName: repositoryName.value,
    isPrivate: visibility.value === 'private'
  })
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent>
      <template v-if="created">
        <DialogHeader>
          <DialogTitle>App created</DialogTitle>
          <DialogDescription>Pushed as one commit; the checks start now</DialogDescription>
        </DialogHeader>
        <div class="bg-muted flex items-center justify-between gap-2 rounded-lg p-3 text-sm">
          <span class="font-semibold">{{ repositoryName }}</span>
          <span class="text-muted-foreground">
            {{ visibility === 'private' ? 'Private' : 'Public' }}
          </span>
        </div>
        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-1">
            <span class="text-xs font-semibold">Site on GitHub Pages</span>
            <Tooltip>
              <TooltipTrigger as-child>
                <Button variant="ghost" size="icon-sm" aria-label="About the site address">
                  <Info />
                </Button>
              </TooltipTrigger>
              <TooltipContent class="max-w-60">
                The address works once Pages is on in the repository settings, with GitHub Actions
                as the source, and the first deploy has run.
              </TooltipContent>
            </Tooltip>
          </div>
          <a
            :href="created.pagesUrl"
            class="text-primary text-sm break-all underline"
            target="_blank"
            rel="noopener"
          >
            {{ created.pagesUrl }}
          </a>
        </div>
        <DialogFooter>
          <Button variant="outline" @click="open = false">Done</Button>
          <Button as="a" :href="created.repositoryUrl" target="_blank" rel="noopener">Open</Button>
        </DialogFooter>
      </template>

      <template v-else>
        <DialogHeader>
          <DialogTitle>Create an app on GitHub</DialogTitle>
          <DialogDescription>A tested app with its pipelines, from this file</DialogDescription>
        </DialogHeader>

        <Alert v-if="error" variant="destructive" role="alert">
          <CircleAlert />
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>

        <div class="flex flex-col gap-2">
          <Label>Framework</Label>
          <Tabs :model-value="framework" @update:model-value="setFramework">
            <TabsList class="w-full" aria-label="Framework">
              <TabsTrigger
                v-for="option in FRAMEWORKS"
                :key="option.value"
                :value="option.value"
                class="flex-1"
              >
                {{ option.label }}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div class="flex flex-col gap-2">
          <Label for="app-repository-name">Repository name</Label>
          <Input
            id="app-repository-name"
            v-model="repositoryName"
            :aria-invalid="!isNameValid"
            autocomplete="off"
          />
        </div>

        <div class="flex flex-col gap-2">
          <Label>Visibility</Label>
          <Tabs v-model="visibility">
            <TabsList class="w-full" aria-label="Visibility">
              <TabsTrigger value="private" class="flex-1">Private</TabsTrigger>
              <TabsTrigger value="public" class="flex-1">Public</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div v-if="!hasToken" class="flex flex-col gap-2">
          <div class="flex items-center gap-1">
            <Label for="app-github-token">GitHub token</Label>
            <Tooltip>
              <TooltipTrigger as-child>
                <Button variant="ghost" size="icon-sm" aria-label="About the GitHub token">
                  <Info />
                </Button>
              </TooltipTrigger>
              <TooltipContent class="max-w-60">
                A fine-grained token that may create repositories and write their contents. It is
                kept on this server for your account only and is never shown again.
              </TooltipContent>
            </Tooltip>
          </div>
          <Input
            id="app-github-token"
            v-model="token"
            type="password"
            placeholder="github_pat_..."
            autocomplete="off"
          />
        </div>

        <DialogFooter>
          <Button variant="outline" @click="open = false">Cancel</Button>
          <Button :disabled="!canCreate" @click="create">
            {{ isBusy ? 'Creating...' : 'Create' }}
          </Button>
        </DialogFooter>
      </template>
    </DialogContent>
  </Dialog>
</template>
