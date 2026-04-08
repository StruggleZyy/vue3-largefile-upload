// 定义三个核心 API 接口：上传切片、合并切片、检查文件是否存在。

import service from '@/utils/request'

/**
 * [uploadFile] - 上传切片参数
 * @param fileHash 文件hash，String
 * @param fileSize 文件大小，Number
 * @param fileName 文件名称，String
 * @param index 多文件上传中的所在index，number
 * @param chunkFile 切片文件本身，File || Blob || void
 * @param chunkHash 切片文件hash，String
 * @param chunkSize 分片大小，Number
 * @param chunkNumber 切片总数量，Number
 * @param finish 是否上传完成，可选参数，Boolean
 */

//上传单个切片
export function uploadFile(data,onCancel){
    const controller=new AbortController()
//signal会发出中止信号,axios检测到该信号后会中止当前的切片上传请求。
    const signal=controller.signal

    const request=service({
        url:'/upload',
        method:'POST',
        data,
        signal,
    })
    if(typeof onCancel==='function'){
        onCancel(()=>controller.abort())

    }
    return request
}

/**
 * [mergeChunk] - 合并切片
 * @param chunkSize 分片大小，Number
 * @param fileName 文件名称，String
 * @param fileSize 文件大小，Number
 */

// 合并所有切片
export function mergeChunk(data){
    return service({
        url:'/merge',
        method:'POST',
        data,  
    })
}

/**
 * [checkFile] - 检查文件是否存在
 * @param fileHash 文件hash，String
 * @param fileName 文件名称，String
 */

// 检查文件是否存在
export function checkFile(data){
    return service({
        url:'/check',
        method:'POST',
        data,
    })
}
