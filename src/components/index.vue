<template>
  <div class="page">
    <div class="page_top">
      <p>正在上传 ({{ statistics }})</p>
      <div class="page_top_right" :style="{ 'justify-content': uploadFileList.length > 1 ? 'space-between' : 'flex-end' }">
        <p class="clear_btn" @click="cancelAll" v-if="uploadFileList.length > 1">全部取消</p>
      </div>
    </div>
    <div class="content" ref="contentRef">
      <ListItem
        :uploadFileList="uploadFileList"
        @pauseUpload="pauseUpload"
        @resumeUpload="resumeUpload"
        @cancelSingle="cancelSingle" />
    </div>
    <div class="bottom_box">
      <div class="input_btn">
        选择文件上传
        <input type="file" multiple class="is_input" @change="hanldeUploadFile" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { uploadFile, checkFile, mergeChunk } from '@/api/index.js'
import ListItem from '@/components/ListItem/index.vue'

// 切片大小（1MB）
const chunkSize = 1 * 1024 * 1024
// 上传文件列表
const uploadFileList = ref([])
// 请求最大并发数
const maxRequest = ref(6)

// 计算上传统计信息
const statistics = computed(() => {
  const otherArr = uploadFileList.value.filter((item) => item.state !== 4)
  return `${otherArr.length}/${uploadFileList.value.length}`
})

// 生成文件哈希（Web Worker）
const useWorker = (file) => {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('@/worker/hash-worker.js', import.meta.url))
    worker.postMessage({ file, chunkSize: chunkSize })
    worker.onmessage = (e) => {
      const { fileHash, fileChunkList } = e.data
      if (fileHash) {
        resolve({ fileHash, fileChunkList })
      }
    }
  })
}

// 暂停上传
const pauseUpload = (taskArrItem, elsePause = true) => {
  if (![4, 6].includes(taskArrItem.state)) {
    taskArrItem.state = elsePause ? 3 : 5
  }
  taskArrItem.errNumber = 0
  if (taskArrItem.whileRequests.length > 0) {
    for (const itemB of taskArrItem.whileRequests) {
      itemB.cancel ? itemB.cancel() : ''
    }
  }
}

// 继续上传
const resumeUpload = (taskArrItem) => {
  taskArrItem.state = 2
  taskArrItem.allChunkList.push(...taskArrItem.whileRequests)
  taskArrItem.whileRequests = []
  uploadSignleFile(taskArrItem)
}

// 取消单个文件
const cancelSingle = async (taskArrItem) => {
  pauseUpload(taskArrItem)
  uploadFileList.value = uploadFileList.value.filter((itemB) => itemB.fileHash !== taskArrItem.fileHash)
}

// 全部取消
const cancelAll = () => {
  for (const item of uploadFileList.value) {
    pauseUpload(item)
  }
  uploadFileList.value = []
}

// 合并切片
const handleMerge = async (taskArrItem) => {
  const { fileName, fileHash } = taskArrItem
  const res = await mergeChunk({ chunkSize: chunkSize, fileName, fileHash }).catch(() => {})
  if (res && res.code === 0) {
    finishTask(taskArrItem)
    console.log('文件合并成功！')
  } else {
    pauseUpload(taskArrItem, true)
    console.log('文件合并失败！')
  }
  taskArrItem.finishNumber = 0
}

// 更新进度条
const signleFileProgress = (needObj, taskArrItem) => {
  taskArrItem.percentage = Number(((taskArrItem.finishNumber / needObj.chunkNumber) * 100).toFixed(2))
}

// 标记上传完成
const finishTask = (item) => {
  item.percentage = 100
  item.state = 4
}

// 单个文件上传
const uploadSignleFile = (taskArrItem) => {
  if (taskArrItem.allChunkList.length === 0 || taskArrItem.whileRequests.length > 0) {
    return false
  }
  const isTaskArrIng = uploadFileList.value.filter((itemB) => itemB.state === 1 || itemB.state === 2)
  maxRequest.value = Math.ceil(6 / isTaskArrIng.length)
  let whileRequest = taskArrItem.allChunkList.slice(-maxRequest.value)
  taskArrItem.whileRequests.push(...whileRequest)
  if (taskArrItem.allChunkList.length > maxRequest.value) {
    taskArrItem.allChunkList.splice(-maxRequest.value)
  } else {
    taskArrItem.allChunkList = []
  }
  const uploadChunk = async (needObj) => {
    const fd = new FormData()
    const { fileHash, fileSize, fileName, index, chunkFile, chunkHash, chunkSize, chunkNumber } = needObj
    fd.append('fileHash', fileHash)
    fd.append('fileSize', String(fileSize))
    fd.append('fileName', fileName)
    fd.append('index', String(index))
    fd.append('chunkFile', chunkFile)
    fd.append('chunkHash', chunkHash)
    fd.append('chunkSize', String(chunkSize))
    fd.append('chunkNumber', String(chunkNumber))
    const res = await uploadFile(fd, (onCancelFunc) => {
      needObj.cancel = onCancelFunc
    }).catch(() => {})
    if (taskArrItem.state === 3 || taskArrItem.state === 5) {
      return false
    }
    if (!res || res.code === -1) {
      taskArrItem.errNumber++
      if (taskArrItem.errNumber > 3) {
        pauseUpload(taskArrItem, false)
      } else {
        uploadChunk(needObj)
      }
    } else if (res.code === 0) {
      taskArrItem.errNumber > 0 ? taskArrItem.errNumber-- : 0
      taskArrItem.finishNumber++
      needObj.finish = true
      signleFileProgress(needObj, taskArrItem)
      taskArrItem.whileRequests = taskArrItem.whileRequests.filter((item) => item.chunkFile !== needObj.chunkFile)
      if (taskArrItem.finishNumber === chunkNumber) {
        handleMerge(taskArrItem)
      } else {
        uploadSignleFile(taskArrItem)
      }
    }
  }
  for (const item of whileRequest) {
    uploadChunk(item)
  }
}

// 处理文件选择
const hanldeUploadFile = async (e) => {
  const fileEle = e.target
  if (!fileEle || !fileEle.files || fileEle.files.length === 0) {
    return false
  }
  const files = fileEle.files
  Array.from(files).forEach(async (item, i) => {
    const file = item
    let inTaskArrItem = reactive({
      id: new Date() + i,
      state: 0,
      fileHash: '',
      fileName: file.name,
      fileSize: file.size,
      allChunkList: [],
      whileRequests: [],
      finishNumber: 0,
      errNumber: 0,
      percentage: 0,
      cancel: null,
    })
    uploadFileList.value.push(inTaskArrItem)
    inTaskArrItem.state = 1
    if (file.size === 0) {
      inTaskArrItem.state = 6
      pauseUpload(inTaskArrItem, false)
    }
    console.log('文件开始解析')
    const { fileHash, fileChunkList } = await useWorker(file)
    console.log(fileHash, '文件hash计算完成')
    let baseName = ''
    const lastIndex = file.name.lastIndexOf('.')
    baseName = lastIndex === -1 ? file.name : file.name.slice(0, lastIndex)
    inTaskArrItem.fileHash = `${fileHash}${baseName}`
    inTaskArrItem.state = 2
    try {
      const res = await checkFile({
        fileHash: `${fileHash}${baseName}`,
        fileName: file.name,
      })
      if (res.code === 0) {
        const { shouldUpload, uploadedList } = res.data
        if (!shouldUpload) {
          finishTask(inTaskArrItem)
          console.log('文件已存在，实现秒传')
          return false
        }
        inTaskArrItem.allChunkList = fileChunkList.map((item, index) => {
          return {
            fileHash: `${fileHash}${baseName}`,
            fileSize: file.size,
            fileName: file.name,
            index: index,
            chunkFile: item.chunkFile,
            chunkHash: `${fileHash}-${index}`,
            chunkSize: chunkSize,
            chunkNumber: fileChunkList.length,
            finish: false,
          }
        })
        if (uploadedList.length > 0) {
          inTaskArrItem.allChunkList = inTaskArrItem.allChunkList.filter((item) => !uploadedList.includes(item.chunkHash))
          if (!inTaskArrItem.allChunkList.length) {
            await handleMerge(inTaskArrItem)
            return false
          } else {
            inTaskArrItem.allChunkList = inTaskArrItem.allChunkList.map((item) => {
              return { ...item, chunkNumber: inTaskArrItem.allChunkList.length }
            })
          }
        }
        uploadSignleFile(inTaskArrItem)
      }
    } catch (err) {}
  })
}
</script>

<style scoped>
/* 样式代码省略 */
</style>