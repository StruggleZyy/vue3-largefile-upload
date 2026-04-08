<template>
  <div class="file-item" v-for="item in uploadFileList" :key="item.id">
    <div class="file-info">
      <div class="file-name">{{ item.fileName }}</div>
      <div class="file-size">{{ formatSize(item.fileSize) }}</div>
    </div>
    <div class="file-progress">
      <div class="progress-bar" :style="{ width: item.percentage + '%' }"></div>
    </div>
    <div class="file-status">
      <span v-if="item.state === 1">处理中</span>
      <span v-else-if="item.state === 2">上传中</span>
      <span v-else-if="item.state === 3">已暂停</span>
      <span v-else-if="item.state === 4">上传完成</span>
      <span v-else-if="item.state === 5">上传中断</span>
      <span v-else-if="item.state === 6">上传失败</span>
    </div>
    <div class="file-actions">
      <button v-if="item.state === 2" @click="$emit('pauseUpload', item)">暂停</button>
      <button v-else-if="item.state === 3" @click="$emit('resumeUpload', item)">继续</button>
      <button @click="$emit('cancelSingle', item)">取消</button>
    </div>
  </div>
</template>

<script setup>
  import { defineProps, defineEmits } from 'vue'

  const props = defineProps({
    uploadFileList: {
      type: Array,
      default: () => []
    }
  })

  const emit = defineEmits(['pauseUpload', 'resumeUpload', 'cancelSingle'])

  const formatSize = (size) => {
    if (size < 1024) return size + ' B'
    if (size < 1024 * 1024) return (size / 1024).toFixed(2) + ' KB'
    if (size < 1024 * 1024 * 1024) return (size / (1024 * 1024)).toFixed(2) + ' MB'
    return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB'
  }
</script>

<style scoped>
.list_item {
  margin: 0 10px 20px 10px;
  display: flex;
  transition: all 1s;
}
.percentage_bac {
  height: 20px;
  width: 100%;
  border-radius: 8px;
  background-color: #1b1f24;
  margin: 10px 0;
  box-shadow: 0 5px 10px rgba(0, 0, 0, 0.5) inset;
  position: relative;
  overflow: hidden;
}
.percentage_box {
  height: 100%;
  transition: all 0.1s;
  background-color: #73c944;
  border-radius: 8px;
  display: flex;
  justify-content: center;
  align-items: center;
}
.percentage_box_span {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  display: flex;
  justify-content: center;
  font-size: 14px;
  color: #e1eae2;
  height: 20px;
  line-height: 20px;
}
.left_box {
  flex: 1;
  margin: 10px 0;
  font-size: 14px;
}
.left_box_percentage {
  flex: 1;
  margin: 0 10px;
}
.left_box_fileName {
  margin: 0 10px;
  font-weight: bold;
  font-size: 18px;
}
.rightBtn {
  display: flex;
  font-size: 14px;
  justify-content: center;
  align-items: center;
  flex-shrink: 0;
  flex-basis: 180px;
  margin-top: -24px;
}
.my_btn {
  padding: 2px 10px;
  height: 24px;
  border-radius: 8px;
  display: flex;
  cursor: pointer;
  margin: 10px 8px;
  opacity: 0.8;
  display: flex;
  justify-content: center;
  align-items: center;
  user-select: none;
  min-width: 48px;
}
.my_btn:hover {
  opacity: 1;
}
.blueBtn {
  background-color: #409eff;
}
.redBtn {
  background-color: #f56c6c;
}
.bottom_hint {
  opacity: 0.8;
  display: flex;
  align-items: center;
}
</style>