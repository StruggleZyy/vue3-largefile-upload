// 1. 在 Web Worker 中引入 spark-md5 库，用于计算文件的 MD5 唯一哈希值
importScripts('./spark-md5.min.js')

// 2. 监听主线程（页面）发来的消息，接收文件和分片大小配置
self.onmessage = function (e) {
  // 从主线程传递的数据中解构出 要处理的文件 和 分片大小
  const { file, chunkSize } = e.data

  // 3. 创建 MD5 计算实例（ArrayBuffer 模式专门用于处理文件二进制）
  const spark = new self.SparkMD5.ArrayBuffer()

  // 4. 定义变量：存储所有文件分片、切片偏移量
  let fileChunkList = [] // 存放所有分片数据
  let offset = 0          // 切片起始位置

  // 5. 循环：将大文件按照 chunkSize 切成一个个小分片
  while (offset < file.size) {
    // 切割文件：从 offset 开始，截取 chunkSize 长度
    const chunk = file.slice(offset, offset + chunkSize)
    // 将切割好的分片存入数组
    fileChunkList.push({ chunkFile: chunk })
    // 偏移量递增，准备切下一片
    offset += chunkSize
  }

  // 6. 定义变量：计算进度、已读取完成的分片数量
  let progress = 0   // 进度百分比
  let count = 0      // 已读取的分片数量

  // 7. 核心方法：递归读取每个分片，逐片计算 MD5
  const loadNext = (index) => {
    // 创建文件读取器
    const reader = new FileReader()
    // 以二进制(ArrayBuffer)格式读取当前分片
    reader.readAsArrayBuffer(fileChunkList[index].chunkFile)

    // 8. 当前分片读取成功后
    reader.onload = (e) => {
      count++ // 已读分片数 +1
      // 将当前分片的二进制数据追加到 MD5 计算中
      spark.append(e.target.result)

      // 9. 判断：所有分片都读取完毕
      if (count === fileChunkList.length) {
        // MD5 计算完成，生成最终文件唯一 hash
        self.postMessage({
          fileHash: spark.end(),
          fileChunkList  // 返回所有分片
        })
      } else {
        // 10. 未读完：计算并返回实时进度给主线程
        progress += 100 / fileChunkList.length
        self.postMessage({ progress })
        // 递归读取下一个分片
        loadNext(count)
      }
    }
  }

  // 11. 开始从第 0 个分片读取
  loadNext(0)
}