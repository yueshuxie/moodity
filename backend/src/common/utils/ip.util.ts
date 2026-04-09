/**
 * IP 地址工具类
 * 用于从请求中获取客户端真实 IP 地址（支持代理环境）
 */
export class IpUtil {
  /**
   * 从请求对象中获取客户端真实 IP 地址
   * 支持 X-Forwarded-For 和 X-Real-IP 代理头
   */
  static getIpAddress(request: any): string {
    // 优先从 X-Forwarded-For 获取（可能包含多个 IP，取第一个）
    const xForwardedFor = request.headers['x-forwarded-for'];
    if (xForwardedFor && typeof xForwardedFor === 'string') {
      const ips = xForwardedFor.split(',').map((ip) => ip.trim());
      if (ips.length > 0 && ips[0]) {
        return ips[0];
      }
    }

    // 其次从 X-Real-IP 获取
    const xRealIp = request.headers['x-real-ip'];
    if (xRealIp && typeof xRealIp === 'string') {
      return xRealIp;
    }

    // 回退到默认方式
    return (
      request.ip ||
      request.connection?.remoteAddress ||
      request.socket?.remoteAddress ||
      'unknown'
    );
  }
}
